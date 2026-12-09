import { z } from "zod";
import type { Route } from "./router";
import { adminCan, farmer } from "../guard";
import { body, HttpError, idParam, notFound, V } from "../http";
import { q, tx } from "../db";
import { throttle } from "../auth";
import { like, logActivity, notify } from "../common";
import { ADMIN_TRANSITIONS, FARMER_CANCELLABLE, fmtDate, num, STATUS_LABEL, STATUSES, todayIST, type Status } from "@/lib/shared";

const submitSchema = z.object({
  prawnCount: z.number({ error: "Select a prawn count" }).int(),
  quantityKg: z.number({ error: "Enter the quantity in KG" }).positive("Quantity must be more than zero")
    .max(1_000_000, "Quantity looks too high").multipleOf(0.01, "Use at most 2 decimals"),
  harvestDate: V.date,
  message: z.string().trim().max(500, "Message is too long").default(""),
  clientKey: z.string().min(8).max(64), // makes a retried submit safe
});

// What a farmer may see: never admin remarks.
const FARMER_COLS = `id, request_number, prawn_count, quantity_kg::float AS quantity_kg, expected_harvest_date, additional_message, status,
  created_at, updated_at, farmer_name_snapshot, farmer_phone_snapshot, farmer_address_snapshot, farmer_village_snapshot,
  farmer_mandal_snapshot, farmer_district_snapshot, farmer_state_snapshot`;

const events = (requestId: number) =>
  q("SELECT status, farmer_message, created_at FROM request_events WHERE request_id = $1 ORDER BY id", [requestId]);

export const requestRoutes: Route[] = [
  ["GET", "farmer/requests", farmer(async (_r, { user }) => ({
    items: await q(`SELECT ${FARMER_COLS} FROM selling_requests WHERE farmer_id = $1 ORDER BY created_at DESC, id DESC`, [user.id]),
  }))],

  ["GET", "farmer/requests/:id", farmer(async (_r, { user, params }) => {
    const [r] = await q(`SELECT ${FARMER_COLS} FROM selling_requests WHERE id = $1 AND farmer_id = $2`, [idParam(params.id), user.id]);
    if (!r) throw notFound("Request");
    return { ...r, events: await events(r.id), cancellable: FARMER_CANCELLABLE.includes(r.status) };
  })],

  ["POST", "farmer/requests", farmer(async (req, { user }) => {
    const d = await body(req, submitSchema);
    const today = todayIST();
    const limit = todayIST(new Date(Date.now() + 365 * 86400_000));
    if (d.harvestDate < today || d.harvestDate > limit)
      throw new HttpError(400, "Please check the highlighted fields.", { harvestDate: "Choose a date from today up to one year ahead" });

    const [again] = await q("SELECT id, request_number FROM selling_requests WHERE farmer_id = $1 AND client_key = $2", [user.id, d.clientKey]);
    if (again) return again;
    const [count] = await q("SELECT 1 FROM prawn_counts WHERE count = $1 AND is_active", [d.prawnCount]);
    if (!count) throw new HttpError(400, "Please check the highlighted fields.", { prawnCount: "This count is no longer available" });
    await throttle(`sell:${user.id}`, 10);

    const created = await tx(async (q) => {
      // Identity and contact details come only from the signed-in account.
      const [p] = await q(
        `SELECT u.name, u.mobile, p.address, p.village, p.mandal, p.district, p.state
         FROM users u JOIN farmer_profiles p ON p.user_id = u.id WHERE u.id = $1`,
        [user.id],
      );
      const [row] = await q(
        `INSERT INTO selling_requests (request_number, farmer_id, farmer_name_snapshot, farmer_phone_snapshot, farmer_address_snapshot,
           farmer_village_snapshot, farmer_mandal_snapshot, farmer_district_snapshot, farmer_state_snapshot,
           prawn_count, quantity_kg, expected_harvest_date, additional_message, client_key)
         VALUES ('AO-' || to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYMMDD') || '-' || lpad(nextval('request_number_seq')::text, 4, '0'),
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (farmer_id, client_key) DO NOTHING RETURNING id, request_number`,
        [user.id, p.name, p.mobile, p.address, p.village, p.mandal, p.district, p.state, d.prawnCount, d.quantityKg, d.harvestDate, d.message, d.clientKey],
      );
      if (!row) return null;
      await q("INSERT INTO request_events (request_id, status, actor_id) VALUES ($1, 'submitted', $2)", [row.id, user.id]);
      await notify(q, {
        title: `Selling request ${row.request_number} received`,
        body: `We have received your request to sell ${num(d.quantityKg)} KG of ${d.prawnCount} Count prawns (expected harvest ${fmtDate(d.harvestDate)}). Our team will contact you shortly.`,
        category: "selling",
        to: [user.id],
        requestId: row.id,
      });
      await logActivity(q, user, "request_received", `New selling request ${row.request_number} from ${p.name} (${num(d.quantityKg)} KG)`);
      await q("INSERT INTO auth_attempts (key) VALUES ($1)", [`sell:${user.id}`]);
      return row;
    });
    if (created) return created;
    const [existing] = await q("SELECT id, request_number FROM selling_requests WHERE farmer_id = $1 AND client_key = $2", [user.id, d.clientKey]);
    return existing;
  })],

  ["POST", "farmer/requests/:id/cancel", farmer(async (_r, { user, params }) => {
    const id = idParam(params.id);
    await tx(async (q) => {
      const [r] = await q(
        `UPDATE selling_requests SET status = 'cancelled', updated_at = now()
         WHERE id = $1 AND farmer_id = $2 AND status = ANY($3::text[]) RETURNING request_number`,
        [id, user.id, FARMER_CANCELLABLE],
      );
      if (!r) {
        const [exists] = await q("SELECT 1 FROM selling_requests WHERE id = $1 AND farmer_id = $2", [id, user.id]);
        if (!exists) throw notFound("Request");
        throw new HttpError(409, "This request can no longer be cancelled. Please contact Aqua Origin.");
      }
      await q("INSERT INTO request_events (request_id, status, actor_id) VALUES ($1, 'cancelled', $2)", [id, user.id]);
      await notify(q, { title: `Request ${r.request_number} cancelled`, body: "You cancelled this selling request.", category: "selling", to: [user.id], requestId: id });
      await logActivity(q, user, "request_status", `${user.name} cancelled request ${r.request_number}`);
    });
  })],

  ["GET", "admin/requests", adminCan("requests", async (req) => {
    const sp = req.nextUrl.searchParams;
    const filter = sp.get("filter") ?? "all";
    const search = (sp.get("search") ?? "").trim().slice(0, 60);
    const page = Math.max(1, Math.min(100000, Number(sp.get("page")) || 1));
    const size = 15;
    const where: string[] = [];
    const args: unknown[] = [];
    if (filter === "new") where.push("status = 'submitted' AND seen_at IS NULL");
    else if ((STATUSES as readonly string[]).includes(filter)) where.push(`status = $${args.push(filter)}`);
    if (search) {
      const n = args.push(like(search));
      where.push(`(request_number ILIKE $${n} OR farmer_name_snapshot ILIKE $${n} OR farmer_phone_snapshot ILIKE $${n})`);
    }
    const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const [{ total }] = await q(`SELECT count(*)::int AS total FROM selling_requests ${w}`, args);
    const items = await q(
      `SELECT id, request_number, farmer_name_snapshot, farmer_phone_snapshot, farmer_village_snapshot, prawn_count,
         quantity_kg::float AS quantity_kg, expected_harvest_date, created_at, status, (status = 'submitted' AND seen_at IS NULL) AS is_new
       FROM selling_requests ${w} ORDER BY created_at DESC, id DESC LIMIT ${size} OFFSET ${(page - 1) * size}`,
      args,
    );
    const counts = await q(
      "SELECT status, count(*)::int AS n, count(*) FILTER (WHERE status = 'submitted' AND seen_at IS NULL)::int AS unseen FROM selling_requests GROUP BY status",
    );
    return { items, total, page, size, counts };
  })],

  ["GET", "admin/requests/:id", adminCan("requests", async (_r, { params }) => {
    const id = idParam(params.id);
    await q("UPDATE selling_requests SET seen_at = now() WHERE id = $1 AND seen_at IS NULL", [id]);
    const [r] = await q("SELECT *, quantity_kg::float AS quantity_kg FROM selling_requests WHERE id = $1", [id]);
    if (!r) throw notFound("Request");
    delete r.client_key;
    const [current] = await q("SELECT mobile FROM users WHERE id = $1", [r.farmer_id]);
    return { ...r, current_mobile: current?.mobile, events: await events(id), next: ADMIN_TRANSITIONS[r.status as Status] };
  })],

  ["PUT", "admin/requests/:id/remarks", adminCan("requests", async (req, { user, params }) => {
    const id = idParam(params.id);
    const { remarks } = await body(req, z.object({ remarks: z.string().trim().max(2000, "Remarks are too long") }));
    await tx(async (q) => {
      const [r] = await q("UPDATE selling_requests SET admin_remarks = $2, updated_at = now() WHERE id = $1 RETURNING request_number", [id, remarks]);
      if (!r) throw notFound("Request");
      await logActivity(q, user, "request_remarks", `Updated internal remarks on ${r.request_number}`);
    });
  })],

  ["POST", "admin/requests/:id/status", adminCan("requests", async (req, { user, params }) => {
    const id = idParam(params.id);
    const d = await body(req, z.object({ status: z.enum(STATUSES), message: z.string().trim().max(500, "Message is too long").default("") }));
    await tx(async (q) => {
      const [r] = await q("SELECT request_number, status, farmer_id FROM selling_requests WHERE id = $1 FOR UPDATE", [id]);
      if (!r) throw notFound("Request");
      if (!ADMIN_TRANSITIONS[r.status as Status].includes(d.status))
        throw new HttpError(409, `This request is now “${STATUS_LABEL[r.status as Status]}” and cannot be changed to “${STATUS_LABEL[d.status]}”.`);
      await q("UPDATE selling_requests SET status = $2, seen_at = COALESCE(seen_at, now()), updated_at = now() WHERE id = $1", [id, d.status]);
      await q("INSERT INTO request_events (request_id, status, farmer_message, actor_id) VALUES ($1, $2, $3, $4)", [id, d.status, d.message, user.id]);
      await notify(q, {
        title: `Request ${r.request_number}: ${STATUS_LABEL[d.status]}`,
        body: `The status of your selling request is now “${STATUS_LABEL[d.status]}”.` + (d.message ? `\n\nMessage from Aqua Origin: ${d.message}` : ""),
        category: "selling",
        to: [r.farmer_id],
        requestId: id,
        by: user.id,
      });
      await logActivity(q, user, "request_status", `${r.request_number} marked ${STATUS_LABEL[d.status]}`);
    });
  })],
];
