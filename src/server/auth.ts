import { createHash, randomBytes, randomInt } from "node:crypto";
import { cookies, headers } from "next/headers";
import { q } from "./db";
import { HttpError } from "./http";
import { mailEnabled, sendMail } from "./mail";
import type { SessionUser } from "@/lib/shared";

// Farmers and admins use separate cookies so both can be open in one browser.
export type Realm = "farmer" | "admin";
const COOKIE: Record<Realm, string> = { farmer: "ao_farmer", admin: "ao_admin" };
const DAYS: Record<Realm, number> = { farmer: 30, admin: 1 };
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** The mobile app has no cookie jar of its own: it sends the farmer session as a Bearer token. */
async function sessionToken(realm: Realm) {
  if (realm === "farmer") {
    const auth = (await headers()).get("authorization");
    if (auth?.startsWith("Bearer ")) return auth.slice(7);
  }
  return (await cookies()).get(COOKIE[realm])?.value;
}

export async function createSession(userId: number, realm: Realm) {
  const token = randomBytes(32).toString("base64url");
  await q("DELETE FROM sessions WHERE expires_at < now()");
  await q("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))", [
    sha(token), userId, DAYS[realm],
  ]);
  (await cookies()).set(COOKIE[realm], token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: DAYS[realm] * 86400,
  });
  return token;
}

export async function destroySession(realm: Realm) {
  const jar = await cookies();
  const token = await sessionToken(realm);
  if (token) await q("DELETE FROM sessions WHERE token_hash = $1", [sha(token)]);
  jar.delete(COOKIE[realm]);
}

export const currentTokenHash = async (realm: Realm) => sha((await sessionToken(realm)) ?? "");

export async function getUser(realm: Realm): Promise<SessionUser | null> {
  const token = await sessionToken(realm);
  if (!token) return null;
  const roles = realm === "farmer" ? ["farmer"] : ["admin", "super_admin"];
  const [u] = await q<SessionUser>(
    `SELECT u.id, u.name, u.mobile, u.role, u.permissions, u.prefs FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.is_active AND u.role = ANY($2::text[])`,
    [sha(token), roles],
  );
  return u ?? null;
}

/** Throttle: at most `max` events per key in 15 minutes. */
export async function throttle(key: string, max: number) {
  await q("DELETE FROM auth_attempts WHERE at < now() - interval '1 day'");
  const [{ n }] = await q("SELECT count(*)::int AS n FROM auth_attempts WHERE key = $1 AND at > now() - interval '15 minutes'", [key]);
  if (n >= max) throw new HttpError(429, "Too many attempts. Please wait 15 minutes and try again.");
}
export const recordAttempt = (key: string) => q("INSERT INTO auth_attempts (key) VALUES ($1)", [key]);
export const clearAttempts = (key: string) => q("DELETE FROM auth_attempts WHERE key = $1", [key]);

// ---- One-time passwords ----
export type OtpPurpose = "register" | "reset" | "mobile" | "email_reset";
export const otpEnabled = () => ["console", "webhook"].includes(process.env.SMS_PROVIDER ?? "");

async function storeOtp(key: string, purpose: OtpPurpose, throttleKey: string) {
  const [recent] = await q("SELECT 1 FROM otp_codes WHERE mobile = $1 AND purpose = $2 AND sent_at > now() - interval '30 seconds'", [key, purpose]);
  if (recent) throw new HttpError(429, "A code was just sent. Please wait 30 seconds.");
  await throttle(throttleKey, 5);
  await recordAttempt(throttleKey);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await q(
    `INSERT INTO otp_codes (mobile, purpose, code_hash, expires_at) VALUES ($1, $2, $3, now() + interval '10 minutes')
     ON CONFLICT (mobile, purpose) DO UPDATE SET code_hash = $3, attempts = 0, expires_at = now() + interval '10 minutes', sent_at = now()`,
    [key, purpose, sha(code)],
  );
  return code;
}

export async function sendOtp(mobile: string, purpose: OtpPurpose) {
  if (!otpEnabled()) throw new HttpError(503, "SMS verification is not available yet.");
  const code = await storeOtp(mobile, purpose, `otp:${mobile}`);
  const message = `Your Aqua Origin verification code is ${code}. It expires in 10 minutes.`;
  if (process.env.SMS_PROVIDER === "console") {
    console.log(`[aqua-origin OTP] ${mobile} (${purpose}): ${code}`);
    return;
  }
  const res = await fetch(process.env.SMS_WEBHOOK_URL!, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.SMS_WEBHOOK_TOKEN ?? ""}` },
    body: JSON.stringify({ mobile, code, message }),
  });
  if (!res.ok) throw new HttpError(502, "Could not send the SMS. Please try again.");
}

export async function sendEmailResetOtp(email: string, name?: string) {
  if (!mailEnabled()) throw new HttpError(503, "Email password recovery is not configured yet.");
  const key = email.trim().toLowerCase();
  const code = await storeOtp(key, "email_reset", `otp:email:${key}`);
  const greeting = name ? `Hello ${name},` : "Hello,";
  const text = `${greeting}\n\nYour Aqua Origin password recovery code is: ${code}\n\nThis code expires in 10 minutes. If you did not request a password reset, you can safely ignore this email.\n\n— Aqua Origin`;
  const html = `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:20px;color:#0d2228">
    <h2 style="color:#0b7285;margin-top:0">Aqua Origin Password Recovery</h2>
    <p>${greeting}</p>
    <p>Use the verification code below to reset your password:</p>
    <p style="font-size:28px;font-weight:800;letter-spacing:6px;background:#f4faf9;padding:14px 18px;border-radius:12px;text-align:center;color:#062f3a">${code}</p>
    <p style="color:#4b666b;font-size:13px">This code expires in 10 minutes. If you did not request a password reset, please ignore this email.</p>
  </div>`;
  await sendMail({ to: key, subject: "Aqua Origin – Password Recovery Code", text, html });
}

export async function consumeOtp(mobile: string, purpose: OtpPurpose, code: string | undefined) {
  const [row] = await q(
    "UPDATE otp_codes SET attempts = attempts + 1 WHERE mobile = $1 AND purpose = $2 AND expires_at > now() AND attempts < 5 RETURNING code_hash",
    [mobile, purpose],
  );
  if (!row || row.code_hash !== sha(code ?? "")) throw new HttpError(400, "The verification code is incorrect or has expired.", { otp: "Check the code and try again." });
  await q("DELETE FROM otp_codes WHERE mobile = $1 AND purpose = $2", [mobile, purpose]);
}
