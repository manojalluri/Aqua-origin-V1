import { allContent } from "./farm";
import { z } from "zod";
import type { Route } from "./router";
import { admin, adminCan, superAdmin } from "../guard";
import { body, HttpError, idParam, notFound, V } from "../http";
import { q, tx } from "../db";
import { hashPassword, verifyPassword } from "../password";
import { clearAttempts, currentTokenHash, recordAttempt, throttle } from "../auth";
import { isUniqueViolation, like, logActivity } from "../common";
import { can, fmtDateTime, PERMISSIONS, STATUS_LABEL, todayIST, type Status } from "@/lib/shared";

const FARMER = `FROM users u JOIN farmer_profiles p ON p.user_id = u.id WHERE u.role = 'farmer'`;
const IST_DAY = "(created_at AT TIME ZONE 'Asia/Kolkata')::date";

const statusCounts = async (where = "", args: unknown[] = []) => {
  const rows = await q(`SELECT status, count(*)::int AS n FROM selling_requests ${where} GROUP BY status`, args);
  const by = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Record<string, number>;
  return {
    total: rows.reduce((s, r) => s + r.n, 0),
    pending: by.submitted ?? 0,
    under_review: by.under_review ?? 0,
    contacted: by.contacted ?? 0,
    accepted: by.accepted ?? 0,
    completed: by.completed ?? 0,
    rejected: by.rejected ?? 0,
    cancelled: by.cancelled ?? 0,
  };
};

function range(sp: URLSearchParams) {
  const valid = (s: string | null) => (s && V.date.safeParse(s).success ? s : null);
  const to = valid(sp.get("to")) ?? todayIST();
  const from = valid(sp.get("from")) ?? todayIST(new Date(Date.now() - 29 * 86400_000));
  if (from > to) throw new HttpError(400, "The start date must be before the end date.");
  return { from, to, where: `WHERE ${IST_DAY} BETWEEN $1::date AND $2::date`, args: [from, to] };
}

/** Quote a CSV cell and stop spreadsheet formula injection. */
const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export const adminRoutes: Route[] = [
  ["GET", "admin/me", admin(async (_r, { user }) => {
    let fresh: { n: number; latest: number | null } = { n: 0, latest: null };
    if (can(user, "requests"))
      [fresh] = await q("SELECT count(*) FILTER (WHERE status = 'submitted' AND seen_at IS NULL)::int AS n, max(id) AS latest FROM selling_requests");
    let openCalls = 0;
    if (can(user, "calls")) [{ n: openCalls }] = await q("SELECT count(*)::int AS n FROM consultant_calls WHERE status = 'requested'");
    return { user, newRequests: fresh.n, latestRequestId: fresh.latest ?? 0, openCalls };
  })],

  ["GET", "admin/dashboard", admin(async (_r, { user }) => {
    const [{ farmers }] = await q(`SELECT count(*)::int AS farmers ${FARMER}`);
    const allowed = [
      ...(can(user, "farmers") ? ["farmer_registered", "farmer_mobile_changed", "farmer_status", "farmer_account", "password_reset_requested"] : []),
      ...(can(user, "requests") ? ["request_received", "request_status", "request_remarks", "report_export"] : []),
      ...(can(user, "prices") ? ["price_updated"] : []),
      ...(can(user, "notifications") ? ["notification_published", "notification_archived", "notification_deleted"] : []),
      ...(user.role === "super_admin" ? ["admin_account", "settings"] : []),
    ];
    const [list] = await q(
      `SELECT l.published_at, u.name AS published_by FROM price_lists l LEFT JOIN users u ON u.id = l.published_by WHERE l.status = 'published'`,
    );
    return {
      farmers,
      requests: await statusCounts(),
      recentRequests: can(user, "requests")
        ? await q(
            `SELECT id, request_number, farmer_name_snapshot, farmer_phone_snapshot, farmer_village_snapshot, prawn_count,
               quantity_kg::float AS quantity_kg, created_at, status FROM selling_requests ORDER BY created_at DESC, id DESC LIMIT 6`,
          )
        : null,
      recentFarmers: can(user, "farmers")
        ? await q(`SELECT u.id, u.name, u.mobile, p.village, u.created_at ${FARMER} ORDER BY u.created_at DESC LIMIT 5`)
        : null,
      price: {
        list: list ?? null,
        categories: (await q("SELECT count(*)::int AS n FROM prawn_counts WHERE is_active"))[0].n,
        rows: await q(
          `SELECT c.count, p.price::float AS price FROM prawn_prices p JOIN prawn_counts c ON c.id = p.count_id AND c.is_active
           WHERE p.price_list_id = (SELECT id FROM price_lists WHERE status = 'published') ORDER BY c.count`,
        ),
      },
      activity: await q("SELECT id, action, summary, actor_name, created_at FROM admin_activity_logs WHERE action = ANY($1::text[]) ORDER BY id DESC LIMIT 10", [allowed]),
    };
  })],

  ["GET", "admin/farmers", adminCan("farmers", async (req) => {
    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Math.min(100000, Number(sp.get("page")) || 1));
    const size = 15;
    const where: string[] = [];
    const args: unknown[] = [];
    const search = (sp.get("search") ?? "").trim().slice(0, 60);
    if (search) {
      const n = args.push(like(search));
      where.push(`(u.name ILIKE $${n} OR u.mobile ILIKE $${n} OR COALESCE(u.email, '') ILIKE $${n})`);
    }
    for (const key of ["district", "mandal", "village"]) {
      const v = sp.get(key);
      if (v) where.push(`lower(p.${key}) = lower($${args.push(v)})`);
    }
    const w = where.length ? " AND " + where.join(" AND ") : "";
    const [{ total }] = await q(`SELECT count(*)::int AS total ${FARMER} ${w}`, args);
    const items = await q(
      `SELECT u.id, u.name, u.mobile, u.is_active, u.created_at, p.village, p.mandal, p.district,
         (SELECT count(*)::int FROM selling_requests s WHERE s.farmer_id = u.id) AS requests
       ${FARMER} ${w} ORDER BY u.created_at DESC, u.id DESC LIMIT ${size} OFFSET ${(page - 1) * size}`,
      args,
    );
    const places = await q("SELECT DISTINCT district, mandal, village FROM farmer_profiles ORDER BY district, mandal, village LIMIT 5000");
    const resetRequests = await q(
      `SELECT r.id, r.user_id, r.note, r.created_at, u.name, u.mobile
       FROM password_reset_requests r JOIN users u ON u.id = r.user_id
       WHERE r.status = 'pending' ORDER BY r.created_at DESC LIMIT 20`,
    );
    return { items, total, page, size, places, resetRequests };
  })],

  ["GET", "admin/farmers/:id", adminCan("farmers", async (_r, { user, params }) => {
    const id = idParam(params.id);
    const [f] = await q(`SELECT u.id, u.name, u.mobile, COALESCE(u.email, '') AS email, u.is_active, u.created_at, p.village, p.mandal, p.district, p.state, p.address, p.photo ${FARMER} AND u.id = $1`, [id]);
    if (!f) throw notFound("Farmer");
    const requests = await q(
      `SELECT id, request_number, prawn_count, quantity_kg::float AS quantity_kg, expected_harvest_date, created_at, status
       FROM selling_requests WHERE farmer_id = $1 ORDER BY created_at DESC`,
      [id],
    );
    return { ...f, requests, canOpenRequests: can(user, "requests") };
  })],

  ["POST", "admin/farmers/:id/active", adminCan("farmers", async (req, { user, params }) => {
    const id = idParam(params.id);
    const { active } = await body(req, z.object({ active: z.boolean() }));
    await tx(async (q) => {
      const [f] = await q("UPDATE users SET is_active = $2 WHERE id = $1 AND role = 'farmer' RETURNING name", [id, active]);
      if (!f) throw notFound("Farmer");
      if (!active) await q("DELETE FROM sessions WHERE user_id = $1", [id]);
      await logActivity(q, user, "farmer_status", `${active ? "Activated" : "Deactivated"} farmer ${f.name}`);
    });
  })],

  // Assisted account recovery: the admin confirms the farmer's identity by phone first.
  ["POST", "admin/farmers/:id/account", adminCan("farmers", async (req, { user, params }) => {
    const id = idParam(params.id);
    const d = await body(req, z.object({ mobile: V.mobile.optional(), password: V.password.optional() }));
    if (!d.mobile && !d.password) throw new HttpError(400, "Nothing to change.");
    const hash = d.password ? await hashPassword(d.password) : null;
    let targetMobile = d.mobile ?? "";
    try {
      await tx(async (q) => {
        const [f] = await q("SELECT name, mobile FROM users WHERE id = $1 AND role = 'farmer' FOR UPDATE", [id]);
        if (!f) throw notFound("Farmer");
        targetMobile = d.mobile ?? f.mobile;
        await q("UPDATE users SET mobile = COALESCE($2, mobile), password_hash = COALESCE($3, password_hash) WHERE id = $1", [id, d.mobile ?? null, hash]);
        await q("DELETE FROM sessions WHERE user_id = $1", [id]);
        if (d.password) {
          await q("UPDATE password_reset_requests SET status = 'resolved', resolved_by = $2, resolved_at = now() WHERE user_id = $1 AND status = 'pending'", [id, user.id]);
        }
        await logActivity(q, user, "farmer_account", `${d.password ? "Reset password" : "Changed mobile number"} for ${f.name}`);
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new HttpError(409, "That number is already registered.", { mobile: "Already registered" });
      throw e;
    }
    if (targetMobile) await clearAttempts(`login:farmer:${targetMobile}`);
  })],

  ["POST", "admin/password-resets/:id/dismiss", adminCan("farmers", async (_req, { user, params }) => {
    const id = idParam(params.id);
    await q("UPDATE password_reset_requests SET status = 'dismissed', resolved_by = $2, resolved_at = now() WHERE id = $1 AND status = 'pending'", [id, user.id]);
  })],

  ["GET", "admin/reports", adminCan("requests", async (req) => {
    const r = range(req.nextUrl.searchParams);
    const [{ farmers, new_farmers }] = await q(
      `SELECT count(*)::int AS farmers, count(*) FILTER (WHERE ${IST_DAY} BETWEEN $1::date AND $2::date)::int AS new_farmers FROM users WHERE role = 'farmer'`,
      r.args,
    );
    return {
      from: r.from,
      to: r.to,
      farmers,
      newFarmers: new_farmers,
      requests: await statusCounts(r.where, r.args),
      byCount: await q(`SELECT prawn_count AS label, count(*)::int AS requests, sum(quantity_kg)::float AS kg FROM selling_requests ${r.where} GROUP BY 1 ORDER BY 1`, r.args),
      byDistrict: await q(`SELECT max(farmer_district_snapshot) AS label, count(*)::int AS requests, sum(quantity_kg)::float AS kg FROM selling_requests ${r.where} GROUP BY lower(farmer_district_snapshot) ORDER BY 2 DESC, 1`, r.args),
      callsByTopic: await q(`SELECT topic AS label, count(*)::int AS calls FROM consultant_calls ${r.where} GROUP BY 1 ORDER BY 1`, r.args),
      content: (await q(
        `SELECT (SELECT count(*)::int FROM articles WHERE is_published) AS articles,
           (SELECT count(*)::int FROM consultants WHERE is_active) AS consultants`,
      ))[0],
      guide: await allContent().then((c: any) => ({ answers: c.advice.length, feedRows: c.shrimpFeed.length + c.fishFeed.length })),
      byDate: await q(`SELECT ${IST_DAY} AS label, count(*)::int AS requests, sum(quantity_kg)::float AS kg FROM selling_requests ${r.where} GROUP BY 1 ORDER BY 1`, r.args),
    };
  })],

  ["GET", "admin/reports/export", adminCan("requests", async (req, { user }) => {
    const r = range(req.nextUrl.searchParams);
    const rows = await q(`SELECT *, quantity_kg::float AS quantity_kg FROM selling_requests ${r.where} ORDER BY created_at`, r.args);
    const header = ["Request ID", "Submitted (IST)", "Status", "Farmer", "Mobile", "Address", "Village", "Mandal", "District", "State", "Prawn Count", "Quantity KG", "Expected Harvest", "Farmer Message", "Admin Remarks"];
    const lines = rows.map((x) =>
      [x.request_number, fmtDateTime(x.created_at), STATUS_LABEL[x.status as Status], x.farmer_name_snapshot, x.farmer_phone_snapshot, x.farmer_address_snapshot,
        x.farmer_village_snapshot, x.farmer_mandal_snapshot, x.farmer_district_snapshot, x.farmer_state_snapshot, x.prawn_count, x.quantity_kg,
        x.expected_harvest_date, x.additional_message, x.admin_remarks].map(cell).join(","),
    );
    await logActivity(q, user, "report_export", `Exported ${rows.length} requests to CSV`);
    return new Response("﻿" + [header.map(cell).join(","), ...lines].join("\r\n"), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="aqua-origin-requests-${r.from}-to-${r.to}.csv"`,
        "cache-control": "no-store",
      },
    });
  })],

  ["GET", "admin/settings", admin(async (_r, { user }) => {
    const [company] = await q("SELECT name, phone, email, address, notify_on_publish FROM company_settings WHERE id = 1");
    const admins = user.role === "super_admin"
      ? await q("SELECT id, name, mobile, role, permissions, is_active, created_at FROM users WHERE role <> 'farmer' ORDER BY created_at, id")
      : null;
    return { me: user, company, admins };
  })],

  ["PUT", "admin/settings/profile", admin(async (req, { user }) => {
    const d = await body(req, z.object({ name: V.text("Name", 80, 2), prefs: z.object({ badge: z.boolean(), popup: z.boolean() }) }));
    await q("UPDATE users SET name = $2, prefs = $3::jsonb WHERE id = $1", [user.id, d.name, JSON.stringify(d.prefs)]);
  })],

  ["POST", "admin/settings/password", admin(async (req, { user }) => {
    const d = await body(req, z.object({ current: z.string().min(1, "Enter your current password"), password: V.password }));
    await throttle(`pw:${user.id}`, 6);
    const [u] = await q("SELECT password_hash FROM users WHERE id = $1", [user.id]);
    if (!(await verifyPassword(d.current, u.password_hash))) {
      await recordAttempt(`pw:${user.id}`);
      throw new HttpError(400, "Your current password is incorrect.", { current: "Incorrect password" });
    }
    await q("UPDATE users SET password_hash = $2 WHERE id = $1", [user.id, await hashPassword(d.password)]);
    await q("DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2", [user.id, await currentTokenHash("admin")]);
  })],

  ["PUT", "admin/settings/company", superAdmin(async (req, { user }) => {
    const d = await body(req, z.object({
      name: V.text("Company name", 80, 2),
      phone: z.string().trim().max(20).regex(/^[0-9+\-() ]*$/, "Digits only"),
      email: z.union([z.literal(""), z.email("Enter a valid email")]),
      address: z.string().trim().max(300),
      notify_on_publish: z.boolean(),
    }));
    await tx(async (q) => {
      await q("UPDATE company_settings SET name = $1, phone = $2, email = $3, address = $4, notify_on_publish = $5 WHERE id = 1",
        [d.name, d.phone, d.email, d.address, d.notify_on_publish]);
      await logActivity(q, user, "settings", "Updated company information");
    });
  })],

  ["POST", "admin/settings/admins", superAdmin(async (req, { user }) => {
    const d = await body(req, z.object({
      name: V.text("Name", 80, 2), mobile: V.mobile, password: V.password,
      role: z.enum(["admin", "super_admin"]), permissions: z.array(z.enum(PERMISSIONS)),
    }));
    const hash = await hashPassword(d.password);
    try {
      await tx(async (q) => {
        await q("INSERT INTO users (name, mobile, password_hash, role, permissions) VALUES ($1, $2, $3, $4, $5::text[])",
          [d.name, d.mobile, hash, d.role, d.permissions]);
        await logActivity(q, user, "admin_account", `Created ${d.role === "admin" ? "Admin" : "Super Admin"} ${d.name}`);
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new HttpError(409, "That number is already registered.", { mobile: "Already registered" });
      throw e;
    }
  })],

  ["PATCH", "admin/settings/admins/:id", superAdmin(async (req, { user, params }) => {
    const id = idParam(params.id);
    const d = await body(req, z.object({
      role: z.enum(["admin", "super_admin"]).optional(), permissions: z.array(z.enum(PERMISSIONS)).optional(),
      active: z.boolean().optional(), password: V.password.optional(),
    }));
    // Nobody can lock themselves out, so one Super Admin always remains.
    if (id === user.id) throw new HttpError(409, "Use “Change password” for your own account. Another Super Admin must change your access.");
    const hash = d.password ? await hashPassword(d.password) : null;
    await tx(async (q) => {
      const [a] = await q(
        `UPDATE users SET role = COALESCE($2, role), permissions = COALESCE($3::text[], permissions),
           is_active = COALESCE($4, is_active), password_hash = COALESCE($5, password_hash)
         WHERE id = $1 AND role <> 'farmer' RETURNING name`,
        [id, d.role ?? null, d.permissions ?? null, d.active ?? null, hash],
      );
      if (!a) throw notFound("Administrator");
      if (d.active === false || d.password) await q("DELETE FROM sessions WHERE user_id = $1", [id]);
      await logActivity(q, user, "admin_account", `Updated administrator ${a.name}`);
    });
  })],
];
