"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Bell, ChevronRight, IndianRupee, Send } from "lucide-react";
import { useApi } from "@/lib/client";
import { fmtDate, inr } from "@/lib/shared";
import { ListStatus, NO_PRICES, Trend, type PriceData } from "@/components/Prices";
import { btn, Card, CardTitle, Empty, ErrorState, Loading, useToast } from "@/components/ui";

type Home = { prices: PriceData; announcements: { id: number; title: string; body: string; published_at: string; read: boolean }[] };

export default function HomePage() {
  const { data, error, loading, reload } = useApi<Home>("farmer/home", 20000);
  const toast = useToast();
  useEffect(() => {
    if (window.location.search.includes("welcome")) {
      toast("Account created. Welcome to Aqua Origin!");
      window.history.replaceState(null, "", "/home");
    }
  }, [toast]);

  if (loading) return <Loading rows={4} />;
  if (error || !data) return <ErrorState message={error!} retry={reload} />;
  const { list, prices } = data.prices;

  return (
    <div className="space-y-4">
      <section className="bg-brand relative overflow-hidden rounded-3xl p-5 text-white shadow-lift sm:p-7">
        <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full" aria-hidden>
          <path d="M0 80C60 40 130 40 200 72s140 34 200-6v54H0Z" fill="#fff" opacity=".09" />
          <path d="M0 98c70-30 140-18 210 4s130 6 190-24v42H0Z" fill="#fff" opacity=".1" />
        </svg>
        <div className="relative">
          <h1 className="text-2xl font-extrabold sm:text-3xl">Today&rsquo;s Prawn Market Prices</h1>
          <div className="mt-3 text-blue-50">
            {list ? <ListStatus list={list} /> : <p>{NO_PRICES}</p>}
            {list && !list.today && !list.expired && <p className="mt-1 text-sm">No new list has been published today. These are the latest active prices.</p>}
          </div>
          <Link href="/prices" className={btn("secondary") + " mt-4 border-0"}>View all prices <ChevronRight className="size-4" aria-hidden /></Link>
        </div>
      </section>

      <Link href="/sell" className={btn("accent", "lg") + " min-h-16 w-full rounded-2xl text-xl"}>
        <Send className="size-6" aria-hidden /> Sell Your Prawns
      </Link>
      <div className="grid grid-cols-2 gap-3">
        {[
          { href: "/prices", label: "View Prawn Prices", icon: IndianRupee, tone: "bg-aqua-soft text-ocean" },
          { href: "/notifications", label: "View Notifications", icon: Bell, tone: "bg-flame-soft text-flame" },
        ].map((x) => (
          <Link key={x.href} href={x.href} className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-white px-2 py-4 text-center text-sm font-bold shadow-card transition hover:-translate-y-0.5 hover:border-blue-300">
            <span className={`grid size-11 place-items-center rounded-2xl ${x.tone}`}><x.icon className="size-5" aria-hidden /></span> {x.label}
          </Link>
        ))}
      </div>

      {prices.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-extrabold">Price per KG by count</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {prices.map((p) => (
              <li key={p.count_id} className="rounded-3xl border border-line bg-white p-3.5 shadow-card">
                <p className="inline-block rounded-full bg-aqua-soft px-2.5 py-0.5 text-xs font-bold text-ocean">{p.count} Count</p>
                <p className="mt-2 text-2xl font-extrabold text-deep">{inr(p.price)}<span className="text-sm font-semibold text-muted"> /KG</span></p>
                <Trend row={p} />
                {p.changed_at && <p className="text-xs text-muted">Updated {fmtDate(p.changed_at)}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Card>
        <CardTitle>Company announcements</CardTitle>
        {data.announcements.length === 0 ? (
          <Empty title="No announcements yet." />
        ) : (
          <ul className="divide-y divide-line">
            {data.announcements.map((a) => (
              <li key={a.id} className="py-3 first:pt-0 last:pb-0">
                <p className="font-bold">{a.title}</p>
                <p className="line-clamp-2 text-sm text-muted">{a.body}</p>
                <div className="mt-1 flex items-center justify-between text-sm">
                  <span className="text-muted">{fmtDate(a.published_at)}</span>
                  <Link href={`/notifications/${a.id}`} className="inline-flex min-h-8 items-center font-semibold text-sea">
                    Read more <ChevronRight className="size-4" aria-hidden />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
