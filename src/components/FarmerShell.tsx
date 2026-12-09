"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ClipboardList, Home, IndianRupee, Send, User } from "lucide-react";
import { useApi } from "@/lib/client";
import { Logo } from "./Logo";
import { cx } from "./ui";

const NAV = [
  { href: "/home", label: "Home", short: "Home", icon: Home },
  { href: "/prices", label: "Prawn Prices", short: "Prices", icon: IndianRupee },
  { href: "/notifications", label: "Notifications", short: "Alerts", icon: Bell },
  { href: "/sell", label: "Sell to Us", short: "Sell", icon: Send },
  { href: "/requests", label: "My Requests", short: "Requests", icon: ClipboardList },
  { href: "/profile", label: "My Profile", short: "Profile", icon: User },
];

export function FarmerShell({ name, children }: { name: string; children: React.ReactNode }) {
  const path = usePathname();
  const { data } = useApi<{ name: string; unread: number }>("farmer/me", 20000);
  const unread = data?.unread ?? 0;
  const active = (href: string) => path === href || path.startsWith(href + "/");

  return (
    <div className="min-h-dvh pb-28 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-2.5">
          <Link href="/home" className="min-w-0">
            <Logo size={34} />
          </Link>
          <div className="flex gap-2">
            <Link href="/notifications" aria-label={`Notifications, ${unread} unread`} className="relative grid size-11 place-items-center rounded-full bg-aqua-soft text-ocean hover:bg-blue-100">
              <Bell className="size-5" />
              {unread > 0 && (
                <span data-testid="unread" className="absolute -right-1 -top-1 min-w-5 rounded-full bg-flame px-1 text-center text-xs font-bold text-white ring-2 ring-white">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Link>
            <Link href="/profile" aria-label="My profile" className="bg-brand grid size-11 place-items-center rounded-full text-base font-extrabold text-white">
              {(data?.name ?? name).trim().charAt(0).toUpperCase()}
            </Link>
          </div>
        </div>
        <nav aria-label="Main" className="mx-auto hidden max-w-4xl gap-1 px-3 pb-2 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
              className={cx("flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition", active(n.href) ? "bg-ocean text-white shadow-md shadow-blue-600/25" : "text-muted hover:bg-aqua-soft hover:text-ocean")}>
              <n.icon className="size-4" aria-hidden /> {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-4 md:py-6">
        <p className="mb-3 text-sm font-semibold text-muted">Welcome, <span className="text-navy">{data?.name ?? name}</span></p>
        {children}
      </main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 rounded-t-3xl border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_-12px_rgb(30_58_138/0.25)] md:hidden">
        {NAV.map((n) => {
          const sell = n.href === "/sell";
          return (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
              className={cx("flex min-h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-bold", sell ? "text-flame" : active(n.href) ? "text-ocean" : "text-muted")}>
              <span className={cx("grid place-items-center rounded-full", sell ? "bg-flame-grad -mt-6 size-12 text-white shadow-lg shadow-orange-600/35 ring-4 ring-white" : cx("size-8", active(n.href) && "bg-aqua-soft"))}>
                <n.icon className="size-5" aria-hidden />
              </span>
              {n.short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
