import type { Q } from "./db";
import type { Category } from "@/lib/shared";

export const logActivity = (q: Q, actor: { id: number; name: string }, action: string, summary: string) =>
  q("INSERT INTO admin_activity_logs (actor_id, actor_name, action, summary) VALUES ($1, $2, $3, $4)", [actor.id, actor.name, action, summary]);

/** A system notification (price update or request update), delivered at once. */
export async function notify(
  q: Q,
  n: { title: string; body: string; category: Category; to: number[] | "all"; requestId?: number; by?: number },
) {
  const [row] = await q(
    `INSERT INTO notifications (title, body, category, audience, target_ids, status, is_system, request_id, created_by, published_at)
     VALUES ($1, $2, $3, $4, $5::int[], 'published', TRUE, $6, $7, now()) RETURNING id`,
    [n.title, n.body, n.category, n.to === "all" ? "all" : "selected", n.to === "all" ? [] : n.to, n.requestId ?? null, n.by ?? null],
  );
  await deliver(q, row.id, n.to);
  return row.id as number;
}

export async function deliver(q: Q, notificationId: number, to: number[] | "all") {
  if (to === "all") {
    await q(
      `INSERT INTO notification_recipients (notification_id, user_id)
       SELECT $1::int, id FROM users WHERE role = 'farmer' AND is_active ON CONFLICT DO NOTHING`,
      [notificationId],
    );
  } else {
    await q(
      `INSERT INTO notification_recipients (notification_id, user_id)
       SELECT $1::int, id FROM users WHERE role = 'farmer' AND id = ANY($2::int[]) ON CONFLICT DO NOTHING`,
      [notificationId, to],
    );
  }
}

export const like = (s: string) => `%${s.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
export const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "23505";
