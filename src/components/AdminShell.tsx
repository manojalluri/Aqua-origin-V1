"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Menu, X } from "lucide-react";
import { api, useApi, useSubmit } from "@/lib/client";
import { can, type Permission, type SessionUser } from "@/lib/shared";
import { Mark } from "./Logo";
import { Confirm, cx, HeaderContext, useToast } from "./ui";

const NAV: { href: string; label: string; icon: string; sub: string; need?: Permission }[] = [
  { href: "/admin", label: "Dashboard", icon: "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z", sub: "" },
  { href: "/admin/farmers", label: "Farmers", icon: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 7M18 15c2.500.700 4 2.800 4 6", sub: "Registered farmers and their requests", need: "farmers" },
  { href: "/admin/prices", label: "Price Management", icon: "M7 5h11M7 10h11M8 5c7 0 7 10 0 10H7l8 6", sub: "Prices are in ₹ per KG", need: "prices" },
  { href: "/admin/requests", label: "Selling Requests", icon: "M9 4h6v3H9zM9 5H6v16h12V5h-3M9 12h6M9 16h6", sub: "New requests appear here with full farmer details", need: "requests" },
  { href: "/admin/markets", label: "Market & Tiger Rates", icon: "M4 20V4M4 20h16M7 15l4-5 3 3 5-7", sub: "Rates farmers compare in price history", need: "content" },
  { href: "/admin/calls", label: "Consultant Calls", icon: "M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z", sub: "Farmers asking for harvest help", need: "calls" },
  { href: "/admin/announcements", label: "Notifications", icon: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4", sub: "Send updates to farmers", need: "notifications" },
  { href: "/admin/content", label: "Farm Content", icon: "M5 3h10l4 4v14H5zM9 12h6M9 16h6M9 8h3", sub: "News, advisor answers, colour tips and feed charts", need: "content" },
  { href: "/admin/weather", label: "Weather & Moon", icon: "M7 18a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1.500A3.500 3.500 0 0 1 17 18z", sub: "Pond advice, warnings and tithi dates", need: "content" },
  { href: "/admin/languages", label: "Languages", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18", sub: "Wording used in the farmer app", need: "content" },
  { href: "/admin/reports", label: "Reports", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2", sub: "Based on the date each request was submitted", need: "requests" },
  { href: "/admin/settings", label: "Settings", icon: "M4 6h10M18 6h2M4 12h3M11 12h9M4 18h12M20 18h0M16 4v4M9 10v4M18 16v4", sub: "Profile, company and admin access" },
];

export function AdminShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [logout, setLogout] = useState(false);
  const f = useSubmit();
  const toast = useToast();
  const { data } = useApi<{ user: SessionUser; newRequests: number; latestRequestId: number; openCalls?: number }>("admin/me", 8000);
  const me = data?.user ?? user;
  const fresh = data?.newRequests ?? 0;
  const seen = useRef<number | null>(null);

  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    if (!data) return;
    if (seen.current !== null && data.latestRequestId > seen.current && data.user.prefs.popup !== false) toast("New selling request received");
    seen.current = data.latestRequestId;
  }, [data, toast]);

  const [header, setHeader] = useState({ path: "", title: "", sub: "" });
  const pathRef = useRef(path);
  pathRef.current = path;
  const report = useCallback((title: string, sub: string) => setHeader({ path: pathRef.current, title, sub }), []);
  const section = [...NAV].reverse().find((n) => (n.href === "/admin" ? path === n.href : path.startsWith(n.href)));
  const own = header.path === path ? header : null;
  const title = own?.title || section?.label || "Admin";
  const subtitle = own?.sub || (path === "/admin" ? new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }) : section?.href === path ? section.sub : "");
  const role = me.role === "super_admin" ? "Super Admin" : "Admin";
  const initials = me.name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("");
  const badge = (href: string) => (me.prefs.badge === false ? 0 : href === "/admin/requests" ? fresh : href === "/admin/calls" ? data?.openCalls ?? 0 : 0);

  const links = NAV.filter((n) => !n.need || can(me, n.need));
  const active = (href: string) => (href === "/admin" ? path === href : path.startsWith(href));
  const nav = (
    <nav aria-label="Admin" className="flex flex-1 flex-col gap-1">
      {links.map((n) => (
        <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
          className={cx("flex min-h-[46px] shrink-0 items-center gap-[11px] rounded-[10px] px-3 text-[13px] font-bold", active(n.href) ? "bg-ocean text-white" : "text-[#cfe7e6] hover:bg-white/10 hover:text-white")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px] shrink-0" aria-hidden><path d={n.icon} /></svg>
          <span className="flex-1">{n.label}</span>
          {badge(n.href) > 0 && <span data-testid={n.href === "/admin/requests" ? "new-badge" : undefined} className="min-w-5 rounded-full bg-flame px-1.5 text-center text-[11px] font-extrabold leading-5 text-white">{badge(n.href)}</span>}
        </Link>
      ))}
      <button onClick={() => setLogout(true)} className="mt-auto flex min-h-[46px] shrink-0 items-center gap-[11px] rounded-[10px] px-3 text-[13px] font-bold text-[#cfe7e6] hover:bg-white/10 hover:text-white">
        Logout
      </button>
    </nav>
  );
  const brand = (
    <div className="flex items-center gap-2.5 px-2 pb-[22px]">
      <span className="grid size-10 place-items-center rounded-xl bg-white"><Mark size={28} /></span>
      <span className="text-[17px] font-extrabold"><span className="text-[#ffc2a6]">Aqua</span> Origin</span>
    </div>
  );
  const side = "flex flex-col overflow-y-auto bg-[linear-gradient(180deg,#062f3a,#08505c)] px-3 py-5 text-white";

  return (
    <div className="min-h-dvh lg:pl-[232px]">
      <aside className={cx(side, "fixed inset-y-0 left-0 z-40 hidden w-[232px] lg:flex")}>
        {brand}
        {nav}
      </aside>
      {menu && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-navy/50" onClick={() => setMenu(false)} />
          <aside className={cx(side, "absolute inset-y-0 left-0 w-72 max-w-[85%] shadow-lift")}>
            <div className="flex items-start justify-between">
              {brand}
              <button aria-label="Close menu" onClick={() => setMenu(false)} className="p-2"><X /></button>
            </div>
            {nav}
          </aside>
        </div>
      )}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-line bg-white px-4 py-3.5 lg:px-7">
        <div className="flex min-w-0 items-center gap-2">
          <button aria-label="Open menu" onClick={() => setMenu(true)} className="rounded-lg p-2 hover:bg-mist lg:hidden"><Menu /></button>
          <div className="min-w-0">
            <h1 className="truncate text-[21px] font-extrabold leading-tight">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3.5">
          {can(me, "requests") && (
            <Link href="/admin/requests?filter=new" aria-label={`${fresh} new selling requests`} className="flex min-h-11 items-center gap-2 rounded-[10px] border border-[#c6dcda] px-3.5 text-[13px] font-bold hover:bg-mist">
              <Bell className="size-[17px]" aria-hidden />
              <span className="hidden whitespace-nowrap sm:inline">{fresh} new</span>
            </Link>
          )}
          <Link href="/admin/settings" className="flex items-center gap-3.5 leading-tight">
            <span className="bg-brand grid size-[38px] place-items-center rounded-full text-sm font-extrabold text-white" aria-hidden>{initials}</span>
            <span className="hidden flex-col sm:flex">
              <span className="max-w-40 truncate text-[13px] font-extrabold">{me.name}</span>
              <span className="text-[11px] text-muted">{role}</span>
            </span>
          </Link>
        </div>
      </header>
      <main className="space-y-0 px-4 pb-8 pt-[22px] lg:px-7">
        <HeaderContext.Provider value={report}>{children}</HeaderContext.Provider>
      </main>
      {logout && (
        <Confirm title="Logout?" confirm="Logout" busy={f.busy} error={f.error} onClose={() => setLogout(false)}
          onConfirm={() => f.run(async () => { await api("auth/admin-logout", "POST"); window.location.assign("/admin/login"); })}>
          <p>You will be signed out of the admin dashboard.</p>
        </Confirm>
      )}
    </div>
  );
}
