"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useApi } from "@/lib/client";
import { fmtDate, num, STATUS_LABEL, STATUSES, type Status } from "@/lib/shared";
import { cx, DataTable, Empty, ErrorState, Loading, PageHeader, Pagination, Pill, StatusBadge } from "@/components/ui";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function Requests() {
  const params = useSearchParams();
  const filter = params.get("filter") ?? "all";
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => setSearch(text), 300);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => setPage(1), [filter, search]);
  const { data, error, reload } = useApi(`admin/requests?${new URLSearchParams({ filter, search, page: String(page) })}`, 8000);

  const counts: Record<string, number> = {};
  for (const c of data?.counts ?? []) {
    counts[c.status] = c.n;
    counts.all = (counts.all ?? 0) + c.n;
    counts.new = (counts.new ?? 0) + c.unseen;
  }

  return (
    <>
      <PageHeader title="Selling Requests" sub="New requests appear here with full farmer details" />
      <div className="mb-3.5 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {["all", "new", ...STATUSES].map((k) => (
          <Link key={k} href={`/admin/requests?filter=${k}`} aria-current={filter === k ? "true" : undefined}
            className={cx("inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold", filter === k ? "border-ocean bg-ocean text-white" : "border-[#c6dcda] bg-white")}>
            {k === "all" ? "All Requests" : k === "new" ? "New Requests" : STATUS_LABEL[k as Status]}
            {data && <span>· {counts[k] ?? 0}</span>}
          </Link>
        ))}
      </div>
      {error ? <ErrorState message={error} retry={reload} /> : !data ? <Loading /> : (
          <DataTable<any>
            rows={data.items}
            keyOf={(x) => x.id}
            highlight={(x) => x.is_new}
            top={<input type="search" aria-label="Search by request ID, farmer name or phone" placeholder="Search by request ID, farmer name or phone" value={text} onChange={(e) => setText(e.target.value)} className="input mb-3 max-w-md" />}
            footer={data.items.length === 0
              ? <div className="mt-3"><Empty title={search || filter !== "all" ? "No requests match." : "No selling requests yet."} /></div>
              : <Pagination page={data.page} size={data.size} total={data.total} onPage={setPage} />}
            columns={[
              { label: "Request ID", cell: (x) => <span className="inline-flex flex-col items-start gap-1 whitespace-nowrap font-bold">{x.request_number}{x.is_new && <Pill className="bg-amber-200 text-amber-950">New</Pill>}</span> },
              { label: "Farmer Name", cell: (x) => x.farmer_name_snapshot },
              { label: "Phone", cell: (x) => <a className="font-semibold text-sea" href={`tel:+91${x.farmer_phone_snapshot}`}>{x.farmer_phone_snapshot}</a> },
              { label: "Village", cell: (x) => x.farmer_village_snapshot },
              { label: "Count", cell: (x) => x.prawn_count },
              { label: "Qty (KG)", cell: (x) => num(x.quantity_kg) },
              { label: "Harvest Date", cell: (x) => fmtDate(x.expected_harvest_date) },
              { label: "Submitted", cell: (x) => fmtDate(x.created_at) },
              { label: "Status", cell: (x) => <StatusBadge status={x.status as Status} /> },
              { label: "Actions", cell: (x) => <Link href={`/admin/requests/${x.id}`} className="whitespace-nowrap text-[13px] font-bold text-sea">View Details</Link> },
            ]}
          />
      )}
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<Loading />}><Requests /></Suspense>;
}
