import { z } from "zod";
import type { Route } from "./router";
import { open } from "../guard";
import { body, HttpError, V } from "../http";
import { q, tx } from "../db";
import { hashPassword, verifyPassword } from "../password";
import { clearAttempts, consumeOtp, createSession, destroySession, otpEnabled, recordAttempt, sendEmailResetOtp, sendOtp, throttle, type Realm } from "../auth";
import { isUniqueViolation, logActivity } from "../common";
import { mailEnabled } from "../mail";

export const profileFields = {
  name: V.text("Full name", 80, 2),
  village: V.text("Village", 80, 2),
  mandal: V.text("Mandal", 80, 2),
  district: V.text("District", 80, 2),
  state: V.text("State", 60, 2),
  address: V.text("Full address", 300, 5),
};

const registerSchema = z
  .object({
    ...profileFields,
    mobile: V.mobile,
    email: V.email,
    password: V.password,
    confirmPassword: z.string({ error: "Please confirm your password" }).min(1, "Please confirm your password"),
    otp: z.string().optional(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });

const loginSchema = z.object({
  mobile: V.mobile,
  password: z.string({ error: "Password is required" }).min(1, "Password is required").max(100, "Password is too long"),
});

const resetPasswordSchema = z
  .object({
    mobile: V.mobile,
    otp: z.string({ error: "Verification code is required" }).trim().regex(/^\d{6}$/, "Enter the 6-digit verification code"),
    password: V.password,
    confirmPassword: z.string().optional(),
  })
  .refine((d) => d.confirmPassword === undefined || d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

const resetEmailPasswordSchema = z
  .object({
    email: V.email,
    otp: z.string({ error: "Verification code is required" }).trim().regex(/^\d{6}$/, "Enter the 6-digit verification code"),
    password: V.password,
    confirmPassword: z.string().optional(),
  })
  .refine((d) => d.confirmPassword === undefined || d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

// Only the native app gets the token in the response body. Browsers always send an Origin on POST.
const isMobileApp = (req: Request) => req.headers.get("x-aqua-client") === "mobile" && !req.headers.get("origin");

const duplicateMobile = () =>
  new HttpError(409, "An account with this mobile number already exists.", { mobile: "This mobile number is already registered" });

const duplicateEmail = () =>
  new HttpError(409, "An account with this email address already exists.", { email: "This email address is already registered" });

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
    return { company: c, otp: otpEnabled(), emailReset: mailEnabled() };
  })],

  ["POST", "auth/otp", open(async (req) => {
    const { mobile, purpose } = await body(req, z.object({ mobile: V.mobile, purpose: z.enum(["register", "reset"]) }));
    const [exists] = await q("SELECT role FROM users WHERE mobile = $1", [mobile]);
    if (purpose === "register" && exists) throw duplicateMobile();
    // For resets, say nothing about whether the number is registered.
    if (purpose === "register" || exists?.role === "farmer") await sendOtp(mobile, purpose);
  })],

  ["POST", "auth/email-otp", open(async (req) => {
    const { email } = await body(req, z.object({ email: V.email }));
    const [exists] = await q("SELECT role, name, is_active FROM users WHERE lower(email) = lower($1)", [email]);
    // Say nothing about whether the email is registered.
    if (exists?.role === "farmer" && exists.is_active) await sendEmailResetOtp(email, exists.name);
  })],

  ["POST", "auth/register", open(async (req) => {
    const d = await body(req, registerSchema);
    const existing = await q("SELECT mobile, email FROM users WHERE mobile = $1 OR lower(email) = lower($2)", [d.mobile, d.email]);
    for (const row of existing) {
      if (row.mobile === d.mobile) throw duplicateMobile();
      if (row.email && row.email.toLowerCase() === d.email) throw duplicateEmail();
    }
    if (otpEnabled()) await consumeOtp(d.mobile, "register", d.otp);
    const hash = await hashPassword(d.password);
    let id: number;
    try {
      id = await tx(async (q) => {
        const [u] = await q("INSERT INTO users (mobile, email, name, password_hash, role) VALUES ($1, $2, $3, $4, 'farmer') RETURNING id", [d.mobile, d.email, d.name, hash]);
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
    } catch (e: any) {
      if (isUniqueViolation(e)) {
        if (String(e?.constraint ?? "").includes("email") || String(e?.detail ?? "").includes("email")) throw duplicateEmail();
        throw duplicateMobile();
      }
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
    const d = await body(req, resetPasswordSchema);
    await consumeOtp(d.mobile, "reset", d.otp);
    const hash = await hashPassword(d.password);
    await tx(async (q) => {
      const [u] = await q("UPDATE users SET password_hash = $2 WHERE mobile = $1 AND role = 'farmer' RETURNING id, name", [d.mobile, hash]);
      if (u) {
        await q("DELETE FROM sessions WHERE user_id = $1", [u.id]);
        await q("UPDATE password_reset_requests SET status = 'resolved', resolved_at = now() WHERE user_id = $1 AND status = 'pending'", [u.id]);
        await logActivity(q, { id: u.id, name: u.name }, "farmer_account", `${u.name} reset password via OTP`);
      }
    });
    await clearAttempts(`login:farmer:${d.mobile}`);
  })],

  ["POST", "auth/reset-password-email", open(async (req) => {
    if (!mailEnabled()) throw new HttpError(503, "Email password recovery is not configured yet.");
    const d = await body(req, resetEmailPasswordSchema);
    await consumeOtp(d.email, "email_reset", d.otp);
    const hash = await hashPassword(d.password);
    let mobile = "";
    await tx(async (q) => {
      const [u] = await q("UPDATE users SET password_hash = $2 WHERE lower(email) = lower($1) AND role = 'farmer' RETURNING id, name, mobile", [d.email, hash]);
      if (u) {
        mobile = u.mobile;
        await q("DELETE FROM sessions WHERE user_id = $1", [u.id]);
        await q("UPDATE password_reset_requests SET status = 'resolved', resolved_at = now() WHERE user_id = $1 AND status = 'pending'", [u.id]);
        await logActivity(q, { id: u.id, name: u.name }, "farmer_account", `${u.name} reset password via email`);
      }
    });
    if (mobile) await clearAttempts(`login:farmer:${mobile}`);
  })],

  ["POST", "auth/request-password-reset", open(async (req) => {
    const d = await body(req, z.object({
      mobile: V.mobile.optional(),
      email: V.email.optional(),
      note: z.string().trim().max(200, "Note is too long").optional().default(""),
    }).refine((x) => Boolean(x.mobile || x.email), { path: ["email"], message: "Enter your registered email or mobile number" }));
    const key = `pwreq:${d.email ?? d.mobile}`;
    await throttle(key, 3);
    await recordAttempt(key);
    const [u] = d.email
      ? await q("SELECT id, name, mobile FROM users WHERE lower(email) = lower($1) AND role = 'farmer' AND is_active", [d.email])
      : await q("SELECT id, name, mobile FROM users WHERE mobile = $1 AND role = 'farmer' AND is_active", [d.mobile]);
    if (u) {
      const [recent] = await q(
        "SELECT 1 FROM password_reset_requests WHERE user_id = $1 AND status = 'pending' AND created_at > now() - interval '30 minutes'",
        [u.id],
      );
      if (!recent) {
        await tx(async (q) => {
          await q("INSERT INTO password_reset_requests (user_id, note) VALUES ($1, $2)", [u.id, d.note]);
          await logActivity(q, { id: u.id, name: u.name }, "password_reset_requested", `${u.name} (${u.mobile}) requested a password reset`);
        });
      }
    }
  })],
];
