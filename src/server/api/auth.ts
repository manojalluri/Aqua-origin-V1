import { z } from "zod";
import type { Route } from "./router";
import { open } from "../guard";
import { body, HttpError, V } from "../http";
import { q, tx } from "../db";
import { hashPassword, verifyPassword } from "../password";
import { clearAttempts, consumeOtp, createSession, destroySession, otpEnabled, recordAttempt, sendOtp, throttle, type Realm } from "../auth";
import { isUniqueViolation, logActivity } from "../common";

export const profileFields = {
  name: V.text("Full name", 80, 2),
  village: V.text("Village", 80),
  mandal: V.text("Mandal", 80),
  district: V.text("District", 80),
  state: V.text("State", 60),
  address: V.text("Full address", 300, 5),
};

const registerSchema = z
  .object({ ...profileFields, mobile: V.mobile, password: V.password, confirmPassword: z.string(), otp: z.string().optional() })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });

const loginSchema = z.object({
  mobile: V.mobile,
  password: z.string({ error: "Password is required" }).min(1, "Password is required").max(100),
});

// Only the native app gets the token in the response body. Browsers always send an Origin on POST.
const isMobileApp = (req: Request) => req.headers.get("x-aqua-client") === "mobile" && !req.headers.get("origin");

const duplicateMobile = () =>
  new HttpError(409, "An account with this mobile number already exists.", { mobile: "This mobile number is already registered" });

function login(realm: Realm) {
  return open(async (req) => {
    const { mobile, password } = await body(req, loginSchema);
    const key = `login:${realm}:${mobile}`;
    await throttle(key, 8);
    const roles = realm === "farmer" ? ["farmer"] : ["admin", "super_admin"];
    const [u] = await q("SELECT id, password_hash, is_active FROM users WHERE mobile = $1 AND role = ANY($2::text[])", [mobile, roles]);
    // Always run the hash so response time does not reveal whether the number exists.
    const ok = await verifyPassword(password, u?.password_hash ?? `${"0".repeat(32)}:${"0".repeat(128)}`);
    if (!u || !ok) {
      await recordAttempt(key);
      throw new HttpError(401, "Incorrect mobile number or password.");
    }
    if (!u.is_active) throw new HttpError(403, "This account is deactivated. Please contact Aqua Origin.");
    await clearAttempts(key);
    const token = await createSession(u.id, realm);
    if (realm === "farmer" && isMobileApp(req)) return { token };
  });
}

export const authRoutes: Route[] = [
  ["GET", "public/info", open(async () => {
    const [c] = await q("SELECT name, phone, email, address FROM company_settings WHERE id = 1");
    return { company: c, otp: otpEnabled() };
  })],

  ["POST", "auth/otp", open(async (req) => {
    const { mobile, purpose } = await body(req, z.object({ mobile: V.mobile, purpose: z.enum(["register", "reset"]) }));
    const [exists] = await q("SELECT role FROM users WHERE mobile = $1", [mobile]);
    if (purpose === "register" && exists) throw duplicateMobile();
    // For resets, say nothing about whether the number is registered.
    if (purpose === "register" || exists?.role === "farmer") await sendOtp(mobile, purpose);
  })],

  ["POST", "auth/register", open(async (req) => {
    const d = await body(req, registerSchema);
    const [exists] = await q("SELECT 1 FROM users WHERE mobile = $1", [d.mobile]);
    if (exists) throw duplicateMobile();
    if (otpEnabled()) await consumeOtp(d.mobile, "register", d.otp);
    const hash = await hashPassword(d.password);
    let id: number;
    try {
      id = await tx(async (q) => {
        const [u] = await q("INSERT INTO users (mobile, name, password_hash, role) VALUES ($1, $2, $3, 'farmer') RETURNING id", [d.mobile, d.name, hash]);
        await q(
          "INSERT INTO farmer_profiles (user_id, village, mandal, district, state, address) VALUES ($1, $2, $3, $4, $5, $6)",
          [u.id, d.village, d.mandal, d.district, d.state, d.address],
        );
        // New farmers also see recent announcements that were sent to everyone.
        await q(
          `INSERT INTO notification_recipients (notification_id, user_id)
           SELECT id, $1::int FROM notifications WHERE status = 'published' AND audience = 'all' AND published_at > now() - interval '30 days'`,
          [u.id],
        );
        await logActivity(q, { id: u.id, name: d.name }, "farmer_registered", `New farmer registered: ${d.name} (${d.village})`);
        return u.id as number;
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw duplicateMobile();
      throw e;
    }
    const token = await createSession(id, "farmer");
    if (isMobileApp(req)) return { token };
  })],

  ["POST", "auth/login", login("farmer")],
  ["POST", "auth/admin-login", login("admin")],
  ["POST", "auth/logout", open(async () => destroySession("farmer"))],
  ["POST", "auth/admin-logout", open(async () => destroySession("admin"))],

  ["POST", "auth/reset-password", open(async (req) => {
    if (!otpEnabled()) throw new HttpError(503, "Online password reset is not available. Please contact Aqua Origin.");
    const d = await body(req, z.object({ mobile: V.mobile, otp: z.string().min(1, "Enter the code"), password: V.password }));
    await consumeOtp(d.mobile, "reset", d.otp);
    const hash = await hashPassword(d.password);
    const [u] = await q("UPDATE users SET password_hash = $2 WHERE mobile = $1 AND role = 'farmer' RETURNING id", [d.mobile, hash]);
    if (u) await q("DELETE FROM sessions WHERE user_id = $1", [u.id]);
    await clearAttempts(`login:farmer:${d.mobile}`);
  })],
];
