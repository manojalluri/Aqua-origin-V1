import { z } from "zod";
import type { Route } from "./router";
import { farmer } from "../guard";
import { body, HttpError, idParam, notFound, V } from "../http";
import { q, tx } from "../db";
import { hashPassword, verifyPassword } from "../password";
import { consumeOtp, currentTokenHash, otpEnabled, recordAttempt, sendOtp, throttle } from "../auth";
import { isUniqueViolation, logActivity } from "../common";
import { currentPrices } from "./prices";
import { profileFields } from "./auth";

export const unreadCount = async (userId: number) => {
  const [r] = await q(
    `SELECT count(*)::int AS n FROM notification_recipients r JOIN notifications n ON n.id = r.notification_id
     WHERE r.user_id = $1 AND r.read_at IS NULL AND n.status = 'published'`,
    [userId],
  );
  return r.n as number;
};

const NOTIF = `SELECT n.id, n.title, n.body, n.category, n.published_at, n.request_id, n.banner, (r.read_at IS NOT NULL) AS read
  FROM notification_recipients r JOIN notifications n ON n.id = r.notification_id
  WHERE r.user_id = $1 AND n.status = 'published'`;

const getProfile = async (userId: number) => {
  const [p] = await q(
    `SELECT u.name, u.mobile, COALESCE(u.email, '') AS email, u.created_at, p.village, p.mandal, p.district, p.state, p.address, p.photo
     FROM users u JOIN farmer_profiles p ON p.user_id = u.id WHERE u.id = $1`,
    [userId],
  );
  return p;
};

const profileSchema = z.object({
  ...profileFields,
  email: z.union([z.literal(""), V.email]).optional(),
  photo: z.string().max(250_000, "Photo is too large").regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, "Unsupported photo").nullable().optional(),
});

async function checkPassword(userId: number, password: string, field: string) {
  const key = `pw:${userId}`;
  await throttle(key, 6);
  const [u] = await q("SELECT password_hash FROM users WHERE id = $1", [userId]);
  if (!(await verifyPassword(password, u.password_hash))) {
    await recordAttempt(key);
    throw new HttpError(400, "Your current password is incorrect.", { [field]: "Incorrect password" });
  }
}

export const farmerRoutes: Route[] = [
  ["GET", "farmer/me", farmer(async (_r, { user }) => ({ name: user.name, unread: await unreadCount(user.id) }))],

  ["GET", "farmer/home", farmer(async (_r, { user }) => ({
    prices: await currentPrices(),
    announcements: await q(`${NOTIF} AND n.is_system = FALSE ORDER BY n.published_at DESC LIMIT 3`, [user.id]),
  }))],

  ["GET", "farmer/prices", farmer(async () => currentPrices())],

  ["GET", "farmer/notifications", farmer(async (_r, { user }) => ({
    items: await q(`${NOTIF} ORDER BY n.published_at DESC, n.id DESC LIMIT 200`, [user.id]),
  }))],

  ["GET", "farmer/notifications/:id", farmer(async (_r, { user, params }) => {
    const [n] = await q(`${NOTIF} AND n.id = $2`, [user.id, idParam(params.id)]);
    if (!n) throw notFound("Notification");
    return n;
  })],

  ["POST", "farmer/notifications/:id/read", farmer(async (_r, { user, params }) => {
    await q("UPDATE notification_recipients SET read_at = COALESCE(read_at, now()) WHERE user_id = $1 AND notification_id = $2", [user.id, idParam(params.id)]);
  })],

  ["POST", "farmer/notifications/read-all", farmer(async (_r, { user }) => {
    await q("UPDATE notification_recipients SET read_at = now() WHERE user_id = $1 AND read_at IS NULL", [user.id]);
  })],

  ["GET", "farmer/profile", farmer(async (_r, { user }) => ({ ...(await getProfile(user.id)), otp: otpEnabled() }))],

  ["PUT", "farmer/profile", farmer(async (req, { user }) => {
    const d = await body(req, profileSchema);
    try {
      await tx(async (q) => {
        await q("UPDATE users SET name = $2, email = COALESCE(NULLIF($3, ''), email) WHERE id = $1", [user.id, d.name, d.email ?? ""]);
        await q(
          `UPDATE farmer_profiles SET village = $2, mandal = $3, district = $4, state = $5, address = $6,
             photo = CASE WHEN $7::boolean THEN $8::text ELSE photo END, updated_at = now() WHERE user_id = $1`,
          [user.id, d.village, d.mandal, d.district, d.state, d.address, d.photo !== undefined, d.photo ?? null],
        );
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new HttpError(409, "That email address is already registered.", { email: "Already registered" });
      throw e;
    }
  })],

  ["POST", "farmer/profile/otp", farmer(async (req) => {
    const { mobile } = await body(req, z.object({ mobile: V.mobile }));
    const [taken] = await q("SELECT 1 FROM users WHERE mobile = $1", [mobile]);
    if (taken) throw new HttpError(409, "That number is already registered.", { mobile: "Already registered" });
    await sendOtp(mobile, "mobile");
  })],

  ["POST", "farmer/profile/mobile", farmer(async (req, { user }) => {
    if (!otpEnabled()) throw new HttpError(503, "Please contact Aqua Origin to change your mobile number.");
    const d = await body(req, z.object({ mobile: V.mobile, otp: z.string().min(1, "Enter the code"), password: z.string().min(1, "Password is required") }));
    await checkPassword(user.id, d.password, "password");
    await consumeOtp(d.mobile, "mobile", d.otp);
    try {
      await tx(async (q) => {
        await q("UPDATE users SET mobile = $2 WHERE id = $1", [user.id, d.mobile]);
        await logActivity(q, user, "farmer_mobile_changed", `${user.name} verified a new mobile number`);
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new HttpError(409, "That number is already registered.");
      throw e;
    }
  })],

  ["POST", "farmer/password", farmer(async (req, { user }) => {
    const d = await body(req, z.object({
      current: z.string({ error: "Enter your current password" }).min(1, "Enter your current password"),
      password: V.password,
      confirmPassword: z.string().optional(),
    }).refine((x) => x.confirmPassword === undefined || x.password === x.confirmPassword, {
      path: ["confirmPassword"],
      message: "Passwords do not match",
    }));
    await checkPassword(user.id, d.current, "current");
    if (d.current === d.password) {
      throw new HttpError(400, "Please check the highlighted fields.", { password: "Choose a different password from your current one" });
    }
    await q("UPDATE users SET password_hash = $2 WHERE id = $1", [user.id, await hashPassword(d.password)]);
    await q("DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2", [user.id, await currentTokenHash("farmer")]);
  })],
];
