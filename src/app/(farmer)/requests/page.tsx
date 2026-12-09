"use client";
import Link from "next/link";
import { useApi } from "@/lib/client";
import { fmtDate, num, type Status } from "@/lib/shared";
import { btn, Empty, ErrorState, Loading, PageHeader, StatusBadge } from "@/components/ui";

type Item = { id: number; request_number: string; prawn_count: number; quantity_kg: number; created_at: string; expected_harvest_date: string; status: Status };

export default function MyRequests() {
  const { data, error, loading, reload } = useApi<{ items: Item[] }>("farmer/requests", 20000);
  return (
    <>
      <PageHeader title="My Selling Requests">
        <Link href="/sell" className={btn("accent", "sm")}>New request</Link>
      </PageHeader>
      {loading ? <Loading /> : error || !data ? <ErrorState message={error!} retry={reload} /> : data.items.length === 0 ? (
        <Empty title="No selling requests yet.">
          <Link href="/sell" className={btn("primary") + " mt-3"}>Sell Your Prawns</Link>
        </Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.items.map((r) => (
            <li key={r.id}>
              <Link href={`/requests/${r.id}`} className="block rounded-2xl border border-line bg-white p-4 hover:border-sea">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold">{r.request_number}</p>
                  <StatusBadge status={r.status} />
                </div>
                <p className="mt-2 text-lg font-extrabold text-deep">{r.prawn_count} Count · {num(r.quantity_kg)} KG</p>
                <p className="text-sm text-muted">Submitted {fmtDate(r.created_at)}</p>
                <p className="text-sm text-muted">Harvest {fmtDate(r.expected_harvest_date)}</p>
                <p className="mt-2 text-sm font-semibold text-sea">View details</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
