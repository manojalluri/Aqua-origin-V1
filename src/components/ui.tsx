"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Inbox, Loader2, X } from "lucide-react";
import { STATUS_LABEL, type Status } from "@/lib/shared";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const VARIANT = {
  primary: "bg-ocean text-white hover:brightness-110",
  accent: "bg-flame text-white hover:brightness-110",
  cta: "bg-flame-grad text-white shadow-lg shadow-orange-700/30 hover:brightness-105",
  secondary: "bg-white text-navy border border-[#c6dcda] hover:border-ocean hover:bg-aqua-soft",
  danger: "bg-red-700 text-white hover:bg-red-800",
  warn: "bg-white text-red-700 border border-red-200 hover:bg-red-50",
  success: "bg-emerald-700 text-white hover:bg-emerald-800",
  ghost: "text-sea hover:bg-aqua-soft",
};
export const btn = (variant: keyof typeof VARIANT = "primary", size: "sm" | "md" | "lg" = "md") =>
  cx(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-bold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none",
    size === "sm" ? "min-h-9 rounded-[10px] px-3 text-[13px]" : size === "lg" ? "min-h-14 rounded-2xl px-6 text-lg" : "min-h-11 rounded-[10px] px-4 text-[13px]",
    VARIANT[variant],
  );

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANT; size?: "sm" | "md" | "lg"; busy?: boolean };
export function Button({ variant = "primary", size = "md", busy, className, children, disabled, ...p }: BtnProps) {
  return (
    <button type="button" {...p} disabled={disabled || busy} aria-busy={busy} className={cx(btn(variant, size), className)}>
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export const Card = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <section className={cx("min-w-0 rounded-2xl border border-line bg-white p-[18px] shadow-card", className)}>{children}</section>
);

export const CardTitle = ({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) => (
  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
    <h2 className="text-sm font-extrabold">{children}</h2>
    {action}
  </div>
);

/** In the admin panel the page title sits in the white top bar, as in the design. */
export const HeaderContext = createContext<((title: string, sub: string) => void) | null>(null);

export function PageHeader({ title, sub, back, children }: { title: string; sub?: React.ReactNode; back?: string; children?: React.ReactNode }) {
  const setHeader = useContext(HeaderContext);
  const text = typeof sub === "string" ? sub : "";
  useEffect(() => setHeader?.(title, text), [setHeader, title, text]);
  const heading = !setHeader;
  if (!heading && !back && !children && (!sub || text)) return null;
  return (
    <div className="mb-3.5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {back && (
          <Link href={back} className="mb-1 inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-sea">
            <ChevronLeft className="size-4" aria-hidden /> Back
          </Link>
        )}
        {heading && <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>}
        {sub && (heading || !text) && <div className="mt-0.5 text-sm text-muted">{sub}</div>}
      </div>
      {children && <div className="ml-auto flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

type FieldProps = { label: string; error?: string; hint?: string; optional?: boolean };
function Wrap({ id, label, error, hint, optional, children }: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-msg`} className="mt-1 text-sm font-medium text-red-700">{error}</p>
      ) : hint ? (
        <p id={`${id}-msg`} className="mt-1 text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
const aria = (id: string, p: FieldProps) => ({ "aria-invalid": !!p.error, "aria-describedby": p.error || p.hint ? `${id}-msg` : undefined });

type InputProps = FieldProps & React.InputHTMLAttributes<HTMLInputElement> & { icon?: React.ElementType; action?: React.ReactNode };
export function Input({ label, error, hint, optional, className, icon: Icon, action, ...p }: InputProps) {
  const id = useId();
  const f = { label, error, hint, optional };
  return (
    <Wrap id={id} {...f}>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-sea" aria-hidden />}
        <input id={id} {...aria(id, f)} {...p} className={cx("input", Icon ? "has-icon" : null, action ? "has-action" : null, className)} />
        {action && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{action}</div>}
      </div>
    </Wrap>
  );
}
export function Textarea({ label, error, hint, optional, ...p }: FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  const f = { label, error, hint, optional };
  return (
    <Wrap id={id} {...f}>
      <textarea id={id} rows={3} {...aria(id, f)} {...p} className="input" />
    </Wrap>
  );
}
export function Select({ label, error, hint, optional, children, ...p }: FieldProps & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  const f = { label, error, hint, optional };
  return (
    <Wrap id={id} {...f}>
      <select id={id} {...aria(id, f)} {...p} className="input">{children}</select>
    </Wrap>
  );
}
export function Check({ label, ...p }: { label: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex min-h-9 items-center gap-2.5 text-[0.95rem]">
      <input type="checkbox" {...p} className="size-5 shrink-0 accent-(--color-ocean)" />
      <span>{label}</span>
    </label>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "info" | "warning"; children: React.ReactNode }) {
  if (!children) return null;
  const style = {
    error: "border-red-200 bg-red-50 text-red-800",
    success: "border-green-200 bg-green-50 text-green-800",
    info: "border-sky-200 bg-sky-50 text-sky-900",
    warning: "border-amber-300 bg-amber-50 text-amber-900",
  }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={cx("rounded-xl border px-3.5 py-2.5 text-sm font-medium", style)}>
      {children}
    </div>
  );
}

const TONE: Record<Status, string> = {
  submitted: "bg-[#e3effd] text-[#075985]",
  under_review: "bg-amber-100 text-amber-900",
  contacted: "bg-violet-100 text-violet-800",
  accepted: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  completed: "bg-teal-100 text-teal-900",
  cancelled: "bg-slate-200 text-slate-700",
};
export const Pill = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <span className={cx("inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-extrabold", className)}>{children}</span>
);
export const StatusBadge = ({ status }: { status: Status }) => <Pill className={TONE[status]}>{STATUS_LABEL[status]}</Pill>;

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-2xl border border-line bg-white" />
      ))}
    </div>
  );
}
export function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  return (
    <Card className="text-center">
      <AlertTriangle className="mx-auto size-8 text-amber-600" aria-hidden />
      <p className="mt-2 font-semibold">{message}</p>
      <Button variant="secondary" className="mt-3" onClick={retry}>Try again</Button>
    </Card>
  );
}
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-blue-200 bg-white/80 px-4 py-9 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-aqua-soft"><Inbox className="size-7 text-sea" aria-hidden /></span>
      <p className="mt-2 font-semibold">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => (e.preventDefault(), onClose())}
      className={cx("max-h-[90dvh] w-[calc(100%-1.5rem)] rounded-3xl p-0 text-navy shadow-lift", wide ? "max-w-2xl" : "max-w-md")}
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <h2 id={id} className="text-lg font-bold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 hover:bg-mist">
          <X className="size-5" />
        </button>
      </div>
      <div className="space-y-4 p-5">{children}</div>
    </dialog>
  );
}

export function Confirm(p: {
  title: string; children: React.ReactNode; confirm: string; variant?: "primary" | "danger" | "success";
  busy?: boolean; error?: string; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Modal title={p.title} onClose={p.onClose}>
      <div className="space-y-3 text-[0.95rem]">{p.children}</div>
      <Alert>{p.error}</Alert>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={p.onClose}>Go back</Button>
        <Button variant={p.variant ?? "primary"} busy={p.busy} onClick={p.onConfirm}>{p.confirm}</Button>
      </div>
    </Modal>
  );
}

const ToastContext = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((m: string) => {
    clearTimeout(timer.current);
    setMsg(m);
    timer.current = setTimeout(() => setMsg(""), 4500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-6">
        {msg && (
          <div className="flex items-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white shadow-lg">
            <CheckCircle2 className="size-5 shrink-0 text-sky-300" aria-hidden /> {msg}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function Pagination({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-[13px] text-muted">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <span>Page {page} of {pages}</span>
      <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
    </div>
  );
}

export type Column<T> = { label: string; cell: (row: T) => React.ReactNode; className?: string };
/** A card holding a table on tablet/desktop, and stacked cards on phones. */
export function DataTable<T>({ columns, rows, keyOf, highlight, title, action, top, footer }: {
  columns: Column<T>[]; rows: T[]; keyOf: (r: T) => React.Key; highlight?: (r: T) => boolean;
  title?: React.ReactNode; action?: React.ReactNode; top?: React.ReactNode; footer?: React.ReactNode;
}) {
  return (
    <Card>
      {title && <CardTitle action={action}>{title}</CardTitle>}
      {top}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-separate border-spacing-0 text-left text-[13px]">
          <thead className="text-[11px] uppercase tracking-wide text-muted">
            <tr>
              {columns.map((c) => (
                <th key={c.label} scope="col" className={cx("h-[38px] whitespace-nowrap bg-mist px-2.5 font-extrabold first:rounded-l-[10px] last:rounded-r-[10px]", c.className)}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={keyOf(r)} className={cx("transition-colors hover:bg-mist/60", highlight?.(r) && "bg-aqua-soft")}>
                {columns.map((c) => (
                  <td key={c.label} className={cx("h-[52px] border-b border-[#eef2f8] px-2.5 py-2 align-middle", c.className)}>{c.cell(r)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden">
        {rows.map((r) => (
          <li key={keyOf(r)} className={cx("rounded-xl border border-line p-3", highlight?.(r) ? "bg-aqua-soft" : "bg-white")}>
            <dl className="space-y-1.5 text-sm">
              {columns.map((c) => (
                <div key={c.label} className="flex items-start justify-between gap-3">
                  <dt className="text-muted">{c.label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      {footer}
    </Card>
  );
}

/** Row of choice buttons used for tabs and status filters. */
export function Tabs<V extends string>({ options, value, onChange, label }: { options: readonly (readonly [V, string])[]; value: V; onChange: (v: V) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={btn(v === value ? "primary" : "secondary")}>{text}</button>
      ))}
    </div>
  );
}

export const Details = ({ items }: { items: [string, React.ReactNode][] }) => (
  <dl className="divide-y divide-line">
    {items.map(([k, v]) => (
      <div key={k} className="flex items-start justify-between gap-4 py-2">
        <dt className="text-sm text-muted">{k}</dt>
        <dd className="min-w-0 whitespace-pre-line break-words text-right font-semibold">{v}</dd>
      </div>
    ))}
  </dl>
);

const TILE = {
  blue: "bg-[#e3effd] text-[#075985]", violet: "bg-violet-100 text-violet-800", orange: "bg-red-100 text-red-800",
  amber: "bg-amber-100 text-amber-900", green: "bg-green-100 text-green-800", teal: "bg-teal-100 text-teal-900",
};
export function Stat({ label, value, note, icon: Icon, tone = "blue", href }: {
  label: string; value: React.ReactNode; note?: string; icon: React.ElementType; tone?: keyof typeof TILE; href?: string;
}) {
  const inner = (
    <>
      <span className={cx("grid size-10 place-items-center rounded-xl", TILE[tone])}><Icon className="size-[18px]" aria-hidden /></span>
      <p className="mt-2 text-[28px] font-extrabold leading-none">{value}</p>
      <p className="mt-2 text-xs font-semibold text-muted">{label}</p>
      {note && <p className="text-xs text-muted">{note}</p>}
    </>
  );
  const cls = "block rounded-2xl border border-line bg-white p-4 shadow-card";
  return href ? <Link href={href} className={cls + " transition hover:border-ocean"}>{inner}</Link> : <div className={cls}>{inner}</div>;
}
