// Market rates, consultant calls, news and advisory content.
import { z } from "zod";
import type { Route } from "./router";
import { adminCan, farmer } from "../guard";
import { body, HttpError, idParam, notFound, V } from "../http";
import { q, tx } from "../db";
import { isUniqueViolation, logActivity, notify } from "../common";
import {
  ARTICLE_CATEGORIES, CALL_SLOTS, CALL_TOPICS, COUNTS_TIGER, COUNTS_VANNAMEI, DEFAULT_ADVICE, DEFAULT_COLOURS,
  DEFAULT_FISH_FEED, DEFAULT_MOON, DEFAULT_SHRIMP_FEED, LANGUAGES, MARKETS,
} from "@/lib/farm";

const text = (max: number) => z.string().trim().min(1, "Required").max(max, "Too long");
const pairs = z.array(z.object({ title: text(60), text: text(600) })).min(1, "Add at least one").max(30);
const feed = z.array(z.object({ a: text(30), b: text(30), c: text(30) })).min(1, "Add at least one row").max(30);
const dayText = z.union([V.date, z.literal("")]).default("");
const words = z.record(z.string().max(80), z.string().trim().max(160)).refine((o) => Object.keys(o).length <= 300, "Too many entries");

const CONTENT = {
  advice: { schema: pairs, fallback: DEFAULT_ADVICE as unknown, label: "advisor answers" },
  colours: { schema: pairs, fallback: DEFAULT_COLOURS, label: "water colour tips" },
  shrimpFeed: { schema: feed, fallback: DEFAULT_SHRIMP_FEED, label: "shrimp feed chart" },
  fishFeed: { schema: feed, fallback: DEFAULT_FISH_FEED, label: "fish feed chart" },
  moon: { schema: z.object({ amavasya: text(400), pournami: text(400), amavasyaDate: dayText, pournamiDate: dayText }), fallback: DEFAULT_MOON, label: "moon day advice" },
  pondAdvice: { schema: z.object({
    note: z.string().trim().max(600, "Too long").default(""),
    days: z.array(z.object({ date: V.date, text: z.string().trim().max(200, "Too long") })).max(7).default([]),
  }), fallback: { note: "" }, label: "pond advice" },
  ...Object.fromEntries(LANGUAGES.map(([code, name]) => [`words_${code}`, { schema: words, fallback: {}, label: `${name} wording` }])),
  // Phrases a native speaker has checked.
  ...Object.fromEntries(LANGUAGES.map(([code, name]) => [`checked_${code}`, { schema: z.array(z.string().max(80)).max(300), fallback: [], label: `${name} wording checks` }])),
} as Record<string, { schema: z.ZodType; fallback: unknown; label: string }>;

export async function allContent() {
  const saved = new Map((await q("SELECT key, data FROM farm_content")).map((r: any) => [r.key, r.data]));
  return Object.fromEntries(Object.entries(CONTENT).map(([key, c]) => [key, saved.get(key) ?? c.fallback]));
}
const marketRates = () => q("SELECT species, market, count, price::float AS price, updated_at FROM market_rates ORDER BY species, market, count");

const ratesSchema = z.object({
  species: z.enum(["vannamei", "tiger"]),
  rates: z.array(z.object({
    market: z.enum(MARKETS),
    count: z.number().int(),
    price: z.number().positive("Price must be more than zero").max(100000, "Price looks too high").multipleOf(0.01).nullable(),
  })).max(100),
});
const articleSchema = z.object({
  title: V.text("Headline", 120, 3),
  category: z.enum(ARTICLE_CATEGORIES),
  body: V.text("Article", 4000, 10),
  publish: z.boolean(),
});

export const farmRoutes: Route[] = [
  // ---- Farmer ----
  ["GET", "farmer/farm", farmer(async () => ({
    content: await allContent(),
    markets: await marketRates(),
    articles: await q("SELECT id, title, category, body, updated_at FROM articles WHERE is_published ORDER BY updated_at DESC LIMIT 30"),
  }))],

  // Only prices that were really published appear here.
  ["GET", "farmer/price-history", farmer(async () => ({
    items: await q(
      `SELECT c.count, h.new_price::float AS price, h.changed_at FROM price_history h JOIN prawn_counts c ON c.id = h.count_id AND c.is_active
       WHERE h.new_price IS NOT NULL AND h.changed_at > now() - interval '90 days' ORDER BY h.id LIMIT 2000`,
    ),
  }))],

  ["GET", "farmer/calls", farmer(async (_r, { user }) => ({
    // Admin notes are never sent to the farmer.
    items: await q("SELECT id, topic, slot, question, status, created_at FROM consultant_calls WHERE farmer_id = $1 ORDER BY id DESC LIMIT 20", [user.id]),
  }))],

  ["POST", "farmer/calls", farmer(async (req, { user }) => {
    const d = await body(req, z.object({ topic: z.enum(CALL_TOPICS), slot: z.enum(CALL_SLOTS), question: z.string().trim().max(500, "Too long").default("") }));
    await tx(async (q) => {
      const [{ n }] = await q("SELECT count(*)::int AS n FROM consultant_calls WHERE farmer_id = $1 AND status IN ('requested','assigned')", [user.id]);
      if (n >= 3) throw new HttpError(409, "You already have calls waiting. We will phone you soon.");
      await q("INSERT INTO consultant_calls (farmer_id, topic, slot, question) VALUES ($1, $2, $3, $4)", [user.id, d.topic, d.slot, d.question]);
      await logActivity(q, user, "call_requested", `${user.name} asked for a consultant call (${d.topic})`);
    });
  })],

  // ---- Admin: consultant calls ----
  ["GET", "admin/calls", adminCan("calls", async () => ({
    calls: await q(
      `SELECT k.id, k.topic, k.slot, k.question, k.status, k.consultant_id, k.admin_notes, k.created_at, u.name, u.mobile, p.village
       FROM consultant_calls k JOIN users u ON u.id = k.farmer_id JOIN farmer_profiles p ON p.user_id = u.id ORDER BY k.id DESC LIMIT 200`,
    ),
    consultants: await q("SELECT id, name, mobile, is_active FROM consultants ORDER BY name"),
  }))],

  ["PUT", "admin/calls/:id", adminCan("calls", async (req, { user, params }) => {
    const id = idParam(params.id);
    const d = await body(req, z.object({
      status: z.enum(["requested", "assigned", "completed", "cancelled"]),
      consultantId: z.number().int().positive().nullable(),
      notes: z.string().trim().max(2000, "Too long").default(""),
    }));
    if ((d.status === "assigned" || d.status === "completed") && !d.consultantId) throw new HttpError(400, "Assign a consultant first.");
    await tx(async (q) => {
      if (d.consultantId && !(await q("SELECT 1 FROM consultants WHERE id = $1", [d.consultantId])).length) throw notFound("Consultant");
      const [before] = await q("SELECT status, farmer_id, topic FROM consultant_calls WHERE id = $1 FOR UPDATE", [id]);
      if (!before) throw notFound("Call request");
      await q("UPDATE consultant_calls SET status = $2, consultant_id = $3, admin_notes = $4, updated_at = now() WHERE id = $1", [id, d.status, d.consultantId, d.notes]);
      if (before.status !== d.status && d.status === "assigned")
        await notify(q, { title: "Consultant assigned", body: `A consultant will call you about ${before.topic.toLowerCase()}.`, category: "selling", to: [before.farmer_id], by: user.id });
      await logActivity(q, user, "call_updated", `Call request #${id} set to ${d.status}`);
    });
  })],

  ["POST", "admin/consultants", adminCan("calls", async (req, { user }) => {
    const d = await body(req, z.object({ name: V.text("Name", 80, 2), mobile: V.mobile }));
    try {
      await tx(async (q) => {
        await q("INSERT INTO consultants (name, mobile) VALUES ($1, $2)", [d.name, d.mobile]);
        await logActivity(q, user, "consultant_added", `Added consultant ${d.name}`);
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new HttpError(409, "That mobile number is already a consultant.", { mobile: "Already added" });
      throw e;
    }
  })],

  ["POST", "admin/consultants/:id/toggle", adminCan("calls", async (_r, { user, params }) => {
    const id = idParam(params.id);
    await tx(async (q) => {
      const [c] = await q("UPDATE consultants SET is_active = NOT is_active WHERE id = $1 RETURNING name, is_active", [id]);
      if (!c) throw notFound("Consultant");
      await logActivity(q, user, "consultant_changed", `${c.is_active ? "Activated" : "Deactivated"} consultant ${c.name}`);
    });
  })],

  // ---- Admin: market rates and content ----
  ["GET", "admin/markets", adminCan("content", async () => ({
    // For the "Copy from our prices" button.
    ours: await q(
      `SELECT c.count, p.price::float AS price FROM prawn_prices p JOIN prawn_counts c ON c.id = p.count_id AND c.is_active
       WHERE p.price_list_id = (SELECT id FROM price_lists WHERE status = 'published') ORDER BY c.count`,
    ), rates: await marketRates() }))],

  ["PUT", "admin/markets", adminCan("content", async (req, { user }) => {
    const d = await body(req, ratesSchema);
    const allowed: readonly number[] = d.species === "tiger" ? COUNTS_TIGER : COUNTS_VANNAMEI;
    if (d.rates.some((r) => !allowed.includes(r.count))) throw new HttpError(400, "Unknown prawn count.");
    await tx(async (q) => {
      for (const r of d.rates) {
        if (r.price === null) await q("DELETE FROM market_rates WHERE species = $1 AND market = $2 AND count = $3", [d.species, r.market, r.count]);
        else await q(
          `INSERT INTO market_rates (species, market, count, price) VALUES ($1, $2, $3, $4)
           ON CONFLICT (species, market, count) DO UPDATE SET price = $4, updated_at = now() WHERE market_rates.price <> $4`,
          [d.species, r.market, r.count, r.price],
        );
      }
      await logActivity(q, user, "market_rates", `Updated ${d.species} market rates`);
    });
  })],

  ["GET", "admin/content", adminCan("content", async () => ({
    content: await allContent(),
    articles: await q("SELECT id, title, category, body, is_published, updated_at FROM articles ORDER BY updated_at DESC LIMIT 200"),
  }))],

  ["PUT", "admin/content/:key", adminCan("content", async (req, { user, params }) => {
    const c = Object.hasOwn(CONTENT, params.key) ? CONTENT[params.key] : undefined;
    if (!c) throw notFound("Content");
    const { data } = await body(req, z.object({ data: c.schema }));
    await tx(async (q) => {
      await q("INSERT INTO farm_content (key, data) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET data = $2::jsonb, updated_at = now()", [params.key, JSON.stringify(data)]);
      await logActivity(q, user, "content_updated", `Updated ${c.label}`);
    });
  })],

  ["POST", "admin/articles", adminCan("content", async (req, { user }) => {
    const d = await body(req, articleSchema);
    await tx(async (q) => {
      await q("INSERT INTO articles (title, category, body, is_published) VALUES ($1, $2, $3, $4)", [d.title, d.category, d.body, d.publish]);
      await logActivity(q, user, "article_saved", `Added article “${d.title}”`);
    });
  })],

  ["PUT", "admin/articles/:id", adminCan("content", async (req, { user, params }) => {
    const id = idParam(params.id);
    const d = await body(req, articleSchema);
    await tx(async (q) => {
      const [a] = await q("UPDATE articles SET title = $2, category = $3, body = $4, is_published = $5, updated_at = now() WHERE id = $1 RETURNING id", [id, d.title, d.category, d.body, d.publish]);
      if (!a) throw notFound("Article");
      await logActivity(q, user, "article_saved", `${d.publish ? "Published" : "Saved draft"} article “${d.title}”`);
    });
  })],

  ["DELETE", "admin/articles/:id", adminCan("content", async (_r, { user, params }) => {
    const id = idParam(params.id);
    await tx(async (q) => {
      const [a] = await q("DELETE FROM articles WHERE id = $1 RETURNING title", [id]);
      if (!a) throw notFound("Article");
      await logActivity(q, user, "article_deleted", `Deleted article “${a.title}”`);
    });
  })],
];
