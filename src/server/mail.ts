import nodemailer from "nodemailer";
import { HttpError } from "./http";

const hasSmtp = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const hasResend = () => Boolean(process.env.RESEND_API_KEY);

export const mailEnabled = () =>
  hasResend() || hasSmtp() || process.env.MAIL_PROVIDER === "console";

export async function sendMail({
  to,
  subject,
  text,
  html,
}: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  if (!mailEnabled()) throw new HttpError(503, "Email password recovery is not configured yet.");

  const from = process.env.MAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || "Aqua Origin <no-reply@aquaorigin.local>";

  if (hasResend()) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({ from, to: [to], subject, text, ...(html ? { html } : {}) }),
    });
    if (!res.ok) throw new HttpError(502, "Could not send the recovery email. Please try again.");
    return;
  }

  if (hasSmtp()) {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    try {
      await transporter.sendMail({ from, to, subject, text, ...(html ? { html } : {}) });
    } catch {
      throw new HttpError(502, "Could not send the recovery email. Please try again.");
    }
    return;
  }

  // Console mode for local testing without an external SMTP account.
  console.log(`[aqua-origin EMAIL] To: ${to} | Subject: ${subject}\n${text}`);
}
