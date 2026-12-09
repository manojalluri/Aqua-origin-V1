import { z } from "zod";
import type { Route } from "./router";
import { adminCan } from "../guard";
import { body, HttpError, idParam, notFound, V } from "../http";
import { q, tx, type Q } from "../db";
import { deliver, like, logActivity } from "../common";
import { CATEGORIES } from "@/lib/shared";

const schema = z
  .object({
    title: V.text("Title", 120, 3),
    body: V.text("Description", 2000, 3),
    category: z.enum(CATEGORIES),
    audience: z.enum(["all", "selected"]),
    targetIds: z.array(z.number().int().positive()).max(5000).default([]),
    publish: z.boolean(),
    banner: z.boolean().default(false),
  })
  .refine((d) => d.audience === "all" || d.targetIds.length > 0, { path: ["targetIds"], message: "Select at least one farmer" });

async function publish(q: Q, id: number, audience: string, targets: number[], title: string, actor: { id: number; name: string }) {
  await q("UPDATE notifications SET status = 'published', published_at = now() WHERE id = $1", [id]);
  await deliver(q, id, audience === "all" ? "all" : targets);
  await logActivity(q, actor, "notification_published", `Published announcement “${title}”`);
}

export const notificationRoutes: Route[] = [
  ["GET", "admin/notifications", adminCan("notifications", async () => ({
    // Per-farmer system messages about requests are not listed here.
    items: await q(
      `SELECT n.id, n.title, n.body, n.category, n.audience, n.target_ids, n.status, n.is_system, n.published_at, n.updated_at, n.banner,
         count(r.user_id)::int AS delivered, count(r.read_at)::int AS read
       FROM notifications n LEFT JOIN notification_recipients r ON r.notification_id = n.id
       WHERE n.request_id IS NULL GROUP BY n.id ORDER BY COALESCE(n.published_at, n.updated_at) DESC, n.id DESC LIMIT 200`,
    ),
  }))],

  ["GET", "admin/recipients", adminCan("notifications", async (req) => {
    const search = (req.nextUrl.searchParams.get("search") ?? "").trim().slice(0, 60);
    const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2147483647).slice(0, 5000);
    const items = await q(
      `SELECT u.id, u.name, u.mobile, p.village FROM users u JOIN farmer_profiles p ON p.user_id = u.id
       WHERE u.role = 'farmer' AND u.is_active AND (u.name ILIKE $1 OR u.mobile ILIKE $1 OR p.village ILIKE $1 OR u.id = ANY($2::int[]))
       ORDER BY (u.id = ANY($2::int[])) DESC, u.name LIMIT 50`,
      [search ? like(search) : "%", ids],
    );
    return { items };
  })],

  ["POST", "admin/notifications", adminCan("notifications", async (req, { user }) => {
    const d = await body(req, schema);
    await tx(async (q) => {
      const [n] = await q(
        `INSERT INTO notifications (title, body, category, audience, target_ids, status, created_by, banner)
         VALUES ($1, $2, $3, $4, $5::int[], 'draft', $6, $7) RETURNING id`,
        [d.title, d.body, d.category, d.audience, d.audience === "all" ? [] : d.targetIds, user.id, d.banner],
      );
      if (d.publish) await publish(q, n.id, d.audience, d.targetIds, d.title, user);
    });
  })],

  ["PUT", "admin/notifications/:id", adminCan("notifications", async (req, { user, params }) => {
    const id = idParam(params.id);
    const d = await body(req, schema);
    await tx(async (q) => {
      const [n] = await q("SELECT status, is_system FROM notifications WHERE id = $1 AND request_id IS NULL FOR UPDATE", [id]);
      if (!n) throw notFound("Announcement");
      if (n.is_system || n.status === "archived") throw new HttpError(409, "This announcement cannot be edited.");
      await q("UPDATE notifications SET title = $2, body = $3, category = $4, updated_at = now() WHERE id = $1", [id, d.title, d.body, d.category]);
      await q("UPDATE notifications SET banner = $2 WHERE id = $1", [id, d.banner]);
      if (n.status === "draft") {
        await q("UPDATE notifications SET audience = $2, target_ids = $3::int[] WHERE id = $1", [id, d.audience, d.audience === "all" ? [] : d.targetIds]);
        if (d.publish) await publish(q, id, d.audience, d.targetIds, d.title, user);
      } else {
        await logActivity(q, user, "notification_published", `Edited announcement “${d.title}”`);
      }
    });
  })],

  ["POST", "admin/notifications/:id/archive", adminCan("notifications", async (_r, { user, params }) => {
    const id = idParam(params.id);
    await tx(async (q) => {
      const [n] = await q("UPDATE notifications SET status = 'archived', updated_at = now() WHERE id = $1 AND request_id IS NULL AND status = 'published' RETURNING title", [id]);
      if (!n) throw notFound("Published announcement");
      await logActivity(q, user, "notification_archived", `Archived announcement “${n.title}”`);
    });
  })],

  ["DELETE", "admin/notifications/:id", adminCan("notifications", async (_r, { user, params }) => {
    const id = idParam(params.id);
    await tx(async (q) => {
      const [n] = await q("DELETE FROM notifications WHERE id = $1 AND request_id IS NULL RETURNING title", [id]);
      if (!n) throw notFound("Announcement");
      await logActivity(q, user, "notification_deleted", `Deleted announcement “${n.title}”`);
    });
  })],
];
