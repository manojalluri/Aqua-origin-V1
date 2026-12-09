"use client";
import Link from "next/link";
import { Send } from "lucide-react";
import { useApi } from "@/lib/client";
import { fmtDate, inr } from "@/lib/shared";
import { ListStatus, NO_PRICES, Trend, type PriceData } from "@/components/Prices";
import { btn, cx, Empty, ErrorState, Loading, PageHeader, Pill } from "@/components/ui";

export default function PricesPage() {
  const { data, error, loading, reload } = useApi<PriceData>("farmer/prices", 20000);
  if (loading) return <Loading rows={4} />;
  if (error || !data) return <ErrorState message={error!} retry={reload} />;

  return (
    <>
      <PageHeader title="Today's Prawn Prices" sub={data.list ? <ListStatus list={data.list} /> : undefined} />
      {!data.list || data.prices.length === 0 ? (
        <Empty title={NO_PRICES} />
      ) : (
        <>
          {/* Phones: one compact card per count so prices can be compared at a glance. */}
          <ul className="space-y-2 md:hidden">
            {data.prices.map((p) => (
              <li key={p.count_id} className={cx("rounded-2xl border px-4 py-3 shadow-card", p.just_updated ? "border-blue-300 bg-aqua-soft" : "border-line bg-white")}>
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-full bg-aqua-soft px-3 py-1 text-base font-extrabold text-ocean ring-1 ring-blue-100">{p.count} Count</span>
                  <span className="text-2xl font-extrabold text-deep">{inr(p.price)}<span className="text-sm font-semibold text-muted"> /KG</span></span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted">
                  <span>
                    {p.changed_at && `Updated ${fmtDate(p.changed_at)}`}
                    {p.just_updated && <Pill className="ml-2 bg-flame text-white">New</Pill>}
                  </span>
                  <Trend row={p} />
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-hidden rounded-3xl border border-line bg-white shadow-card md:block">
            <table className="w-full text-left">
              <thead className="border-b border-line bg-mist/70 text-sm text-muted">
                <tr>{["Count", "Price per KG", "Change", "Last updated"].map((h) => <th key={h} scope="col" className="px-4 py-2.5 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.prices.map((p) => (
                  <tr key={p.count_id} className={cx(p.just_updated && "bg-aqua-soft")}>
                    <td className="px-4 py-2.5 font-bold">{p.count} Count</td>
                    <td className="px-4 py-2.5 text-xl font-extrabold text-deep">{inr(p.price)}</td>
                    <td className="px-4 py-2.5">{p.previous_price === null ? <span className="text-sm text-muted">No earlier price</span> : <Trend row={p} />}</td>
                    <td className="px-4 py-2.5 text-sm">
                      {p.changed_at ? fmtDate(p.changed_at) : "–"}
                      {p.just_updated && <Pill className="ml-2 bg-flame text-white">New</Pill>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <Link href="/sell" className={btn("accent", "lg") + " mt-4 w-full"}>
        <Send className="size-5" aria-hidden /> Sell Your Prawns
      </Link>
    </>
  );
}
