import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}
export const notFound = (what = "Item") => new HttpError(404, `${what} not found.`);

export async function body<S extends z.ZodType>(req: NextRequest, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > 400_000) throw new HttpError(413, "That upload is too large.");
    raw = text ? JSON.parse(text) : {};
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "Invalid request.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[issue.path.join(".")] ??= issue.message;
    throw new HttpError(400, "Please check the highlighted fields.", fields);
  }
  return parsed.data;
}

export const idParam = (v: string) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 2_147_483_647) throw notFound();
  return n;
};

// ---- Validation building blocks ----
const required = (label: string, max: number, min = 1) =>
  z.string({ error: `${label} is required` }).trim()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} is too long`);

export const V = {
  text: required,
  mobile: z.string({ error: "Mobile number is required" }).trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  email: z.string({ error: "Email address is required" }).trim().min(1, "Email address is required").max(120, "Email address is too long")
    .pipe(z.email("Enter a valid email address")).transform((s) => s.toLowerCase()),
  password: z.string({ error: "Password is required" }).min(8, "Use at least 8 characters").max(100, "Password is too long")
    .regex(/[A-Za-z]/, "Include at least one letter").regex(/\d/, "Include at least one number"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")
    .refine((s) => !Number.isNaN(Date.parse(s)) && new Date(s + "T00:00:00Z").toISOString().startsWith(s), "Choose a valid date"),
};

export function sameOrigin(req: NextRequest) {
  // Blocks cross-site form posts (CSRF) on top of SameSite cookies.
  if (req.method === "GET" || req.method === "HEAD") return true;
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "cache-control": "no-store" } });
