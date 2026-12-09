import { z } from "zod";
import type { Route } from "./router";
import { adminCan, farmer } from "../guard";
import { body, HttpError, idParam, notFound, V } from "../http";
import { q, tx, type Q } from "../db";
import { isUniqueViolation, logActivity, notify } from "../common";
import { inr, todayIST } from "@/lib/shared";

const activeList = async () => {
  const [list] = await q(
    `SELECT l.id, l.published_at, l.valid_until, u.name AS published_by FROM price_lists l
     LEFT JOIN users u ON u.id = l.published_by WHERE l.status = 'published'`,
  );
  return list ?? null;
};

/** The farmer-facing active price list. Previous prices come only from real history. */
export async function currentPrices() {
  const list = await activeList();
  if (!list) return { list: null, prices: [] };
  const prices = await q(
    `SELECT c.id AS count_id, c.count, p.price::float AS price,
            h.old_price::float AS previous_price, h.changed_at,
            COALESCE(h.price_list_id = p.price_list_id, FALSE) AS just_updated
     FROM prawn_prices p
     JOIN prawn_counts c ON c.id = p.count_id AND c.is_active
     LEFT JOIN LATERAL (SELECT * FROM price_history WHERE count_id = c.id ORDER BY id DESC LIMIT 1) h ON TRUE
     WHERE p.price_list_id = $1 ORDER BY c.count`,
    [list.id],
  );
  return {
    list: {
      published_at: list.published_at,
      valid_until: list.valid_until,
      expired: !!list.valid_until && list.valid_until < todayIST(),
      today: todayIST(new Date(list.published_at)) === todayIST(),
    },
    prices,
  };
}

const priceSchema = z.object({
  prices: z.array(z.object({
    countId: z.number().int().positive(),
    price: z.number({ error: "Enter a price" }).positive("Price must be more than zero").max(100000, "Price looks too high")
      .multipleOf(0.01, "Use at most 2 decimals").nullable(),
  })).max(100),
  validUntil: V.date.nullable().optional(),
});

/** Create or replace the single draft price list. */
async function saveDraft(q: Q, adminId: number, d: z.infer<typeof priceSchema>) {
  let [draft] = await q("SELECT id FROM price_lists WHERE status = 'draft' FOR UPDATE");
  if (!draft) [draft] = await q("INSERT INTO price_lists (status, created_by) VALUES ('draft', $1) RETURNING id", [adminId]);
  await q("UPDATE price_lists SET valid_until = $2, updated_at = now() WHERE id = $1", [draft.id, d.validUntil ?? null]);
  await q("DELETE FROM prawn_prices WHERE price_list_id = $1", [draft.id]);
  for (const p of d.prices) {
    if (p.price === null) continue;
    const [ok] = await q(
      `INSERT INTO prawn_prices (price_list_id, count_id, price)
       SELECT $1::int, id, $3::numeric FROM prawn_counts WHERE id = $2 AND is_active
       ON CONFLICT (price_list_id, count_id) DO UPDATE SET price = EXCLUDED.price RETURNING count_id`,
      [draft.id, p.countId, p.price],
    );
    if (!ok) throw new HttpError(409, "A count category was changed by someone else. Reload and try again.");
  }
  return draft.id as number;
}

export const priceRoutes: Route[] = [
  ["GET", "farmer/counts", farmer(async () => ({
    counts: await q("SELECT count FROM prawn_counts WHERE is_active ORDER BY count"),
  }))],

  ["GET", "admin/prices", adminCan("prices", async () => {
    const list = await activeList();
    const counts = await q(
      `SELECT c.id, c.count, c.is_active, p.price::float AS price, h.old_price::float AS previous_price, h.changed_at,
              d.price::float AS draft_price,
              EXISTS (SELECT 1 FROM price_history x WHERE x.count_id = c.id) AS has_history
       FROM prawn_counts c
       LEFT JOIN prawn_prices p ON p.count_id = c.id AND p.price_list_id = (SELECT id FROM price_lists WHERE status = 'published')
       LEFT JOIN prawn_prices d ON d.count_id = c.id AND d.price_list_id = (SELECT id FROM price_lists WHERE status = 'draft')
       LEFT JOIN LATERAL (SELECT * FROM price_history WHERE count_id = c.id ORDER BY id DESC LIMIT 1) h ON TRUE
       ORDER BY c.count`,
    );
    const [draft] = await q("SELECT id, valid_until, updated_at FROM price_lists WHERE status = 'draft'");
    const [settings] = await q("SELECT notify_on_publish FROM company_settings WHERE id = 1");
    return { list, counts, draft: draft ?? null, notifyDefault: settings.notify_on_publish };
  })],

  ["GET", "admin/prices/history", adminCan("prices", async () => ({
    lists: await q(
      `SELECT l.id, l.status, l.published_at, u.name AS published_by,
         (SELECT COALESCE(json_agg(json_build_object('count', c.count, 'price', p.price::float) ORDER BY c.count), '[]')
            FROM prawn_prices p JOIN prawn_counts c ON c.id = p.count_id WHERE p.price_list_id = l.id) AS prices,
         (SELECT COALESCE(json_agg(json_build_object('count', c.count, 'from', h.old_price::float, 'to', h.new_price::float) ORDER BY c.count), '[]')
            FROM price_history h JOIN prawn_counts c ON c.id = h.count_id WHERE h.price_list_id = l.id) AS changes
       FROM price_lists l LEFT JOIN users u ON u.id = l.published_by
       WHERE l.status <> 'draft' ORDER BY l.published_at DESC LIMIT 100`,
    ),
  }))],

  ["POST", "admin/counts", adminCan("prices", async (req, { user }) => {
    const { count } = await body(req, z.object({ count: z.number({ error: "Enter a count" }).int("Use a whole number").min(1).max(1000) }));
    try {
      await tx(async (q) => {
        await q("INSERT INTO prawn_counts (count) VALUES ($1)", [count]);
        await logActivity(q, user, "price_updated", `Added ${count} Count category`);
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new HttpError(409, `${count} Count already exists.`, { count: "Already exists" });
      throw e;
    }
  })],

  ["PATCH", "admin/counts/:id", adminCan("prices", async (req, { user, params }) => {
    const id = idParam(params.id);
    const d = await body(req, z.object({ count: z.number().int("Use a whole number").min(1).max(1000).optional(), active: z.boolean().optional() }));
    try {
      await tx(async (q) => {
        const [c] = await q("SELECT count FROM prawn_counts WHERE id = $1 FOR UPDATE", [id]);
        if (!c) throw notFound("Count");
        if (d.count !== undefined && d.count !== c.count) {
          const [used] = await q("SELECT 1 FROM price_history WHERE count_id = $1 LIMIT 1", [id]);
          // Renaming a published count would silently rewrite its price history.
          if (used) throw new HttpError(409, "This count has published price history. Deactivate it and add a new count instead.");
          await q("UPDATE prawn_counts SET count = $2 WHERE id = $1", [id, d.count]);
          await logActivity(q, user, "price_updated", `Changed ${c.count} Count to ${d.count} Count`);
        }
        if (d.active !== undefined) {
          await q("UPDATE prawn_counts SET is_active = $2 WHERE id = $1", [id, d.active]);
          if (!d.active) await q("DELETE FROM prawn_prices WHERE count_id = $1 AND price_list_id IN (SELECT id FROM price_lists WHERE status = 'draft')", [id]);
          await logActivity(q, user, "price_updated", `${d.active ? "Activated" : "Deactivated"} ${d.count ?? c.count} Count`);
        }
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new HttpError(409, "That count already exists.", { count: "Already exists" });
      throw e;
    }
  })],

  ["PUT", "admin/prices/draft", adminCan("prices", async (req, { user }) => {
    const d = await body(req, priceSchema);
    await tx((q) => saveDraft(q, user.id, d));
  })],

  ["DELETE", "admin/prices/draft", adminCan("prices", async () => {
    await q("DELETE FROM price_lists WHERE status = 'draft'");
  })],

  ["POST", "admin/prices/publish", adminCan("prices", async (req, { user }) => {
    const d = await body(req, priceSchema.extend({ notify: z.boolean() }));
    if (!d.prices.some((p) => p.price !== null)) throw new HttpError(400, "Enter at least one price before publishing.");
    if (d.validUntil && d.validUntil < todayIST()) throw new HttpError(400, "“Valid until” cannot be in the past.", { validUntil: "Cannot be in the past" });
    await tx(async (q) => {
      const draftId = await saveDraft(q, user.id, d);
      const [old] = await q("SELECT id FROM price_lists WHERE status = 'published' FOR UPDATE");
      // History: every count whose price changed, was added, or was removed.
      const changes = await q(
        `INSERT INTO price_history (price_list_id, count_id, old_price, new_price, changed_by)
         SELECT $1::int, COALESCE(n.count_id, o.count_id), o.price, n.price, $3::int
         FROM (SELECT * FROM prawn_prices WHERE price_list_id = $1) n
         FULL JOIN (SELECT * FROM prawn_prices WHERE price_list_id = $2) o ON o.count_id = n.count_id
         WHERE n.price IS DISTINCT FROM o.price
         RETURNING count_id, old_price::float AS old_price, new_price::float AS new_price`,
        [draftId, old?.id ?? null, user.id],
      );
      if (old) await q("UPDATE price_lists SET status = 'archived' WHERE id = $1", [old.id]);
      await q("UPDATE price_lists SET status = 'published', published_by = $2, published_at = now() WHERE id = $1", [draftId, user.id]);

      const counts = await q("SELECT id, count FROM prawn_counts");
      const label = new Map(counts.map((c) => [c.id, c.count]));
      const detail = changes
        .filter((c) => c.new_price !== null)
        .slice(0, 8)
        .map((c) => `${label.get(c.count_id)} Count ${inr(c.new_price)}`)
        .join(", ");
      await logActivity(q, user, "price_updated", `Published prawn prices (${changes.length} change${changes.length === 1 ? "" : "s"})`);
      if (d.notify) {
        await notify(q, {
          title: "Today's Prawn Prices Updated",
          body:
            "Aqua Origin has updated the latest count-wise prawn prices. Please check the application for the latest prices." +
            (detail ? `\n\nUpdated (per KG): ${detail}.` : ""),
          category: "price_update",
          to: "all",
          by: user.id,
        });
        await logActivity(q, user, "notification_published", "Sent price-update notification to all farmers");
      }
    });
  })],
];
