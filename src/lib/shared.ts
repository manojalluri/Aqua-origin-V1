// Constants and formatters shared by server and browser.
export const STATUSES = ["submitted", "under_review", "contacted", "accepted", "rejected", "completed", "cancelled"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  submitted: "Submitted",
  under_review: "Under Review",
  contacted: "Contacted",
  accepted: "Accepted",
  rejected: "Rejected",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** Status changes an administrator may make. Enforced on the server. */
export const ADMIN_TRANSITIONS: Record<Status, Status[]> = {
  submitted: ["under_review", "contacted", "accepted", "rejected"],
  under_review: ["contacted", "accepted", "rejected"],
  contacted: ["accepted", "rejected"],
  accepted: ["completed", "rejected"],
  rejected: ["under_review"],
  completed: [],
  cancelled: [],
};

/** A farmer may cancel only before Aqua Origin accepts the request. */
export const FARMER_CANCELLABLE: Status[] = ["submitted", "under_review", "contacted"];

export const CATEGORIES = ["price_update", "announcement", "selling", "general", "dealer", "weather"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABEL: Record<Category, string> = {
  price_update: "Price Update",
  announcement: "Important Announcement",
  selling: "Selling Information",
  general: "General Update",
  dealer: "Dealer Message",
  weather: "Weather Warning",
};
export const FARMER_CATEGORY_LABEL: Record<Category, string> = {
  price_update: "Price Updates",
  announcement: "Company Announcements",
  selling: "Selling Updates",
  general: "General",
  dealer: "Dealer Messages",
  weather: "Weather Warnings",
};

export const PERMISSIONS = ["farmers", "prices", "requests", "notifications", "calls", "content"] as const;
export type Permission = (typeof PERMISSIONS)[number];
export const PERMISSION_LABEL: Record<Permission, string> = {
  farmers: "Farmers",
  prices: "Prawn prices",
  requests: "Selling requests & reports",
  notifications: "Notifications",
  calls: "Consultant calls",
  content: "Market rates & farm content",
};

export type Role = "farmer" | "admin" | "super_admin";
export type SessionUser = {
  id: number;
  name: string;
  mobile: string;
  role: Role;
  permissions: Permission[];
  prefs: { badge?: boolean; popup?: boolean };
};

export const can = (u: SessionUser, p: Permission) => u.role === "super_admin" || (u.role === "admin" && u.permissions.includes(p));

const TZ = "Asia/Kolkata";
export const inr = (n: number | string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n));
export const num = (n: number | string) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(Number(n));
export const fmtDate = (v: string | Date) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(new Date(v));
export const fmtTime = (v: string | Date) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(v));
export const fmtDateTime = (v: string | Date) => `${fmtDate(v)}, ${fmtTime(v)}`;
/** Today's calendar date in India as YYYY-MM-DD. */
export const todayIST = (d: Date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
