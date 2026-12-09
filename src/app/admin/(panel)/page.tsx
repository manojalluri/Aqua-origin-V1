"use client";
import Link from "next/link";
import { useApi } from "@/lib/client";
import { CheckCircle2, ClipboardList, Clock, PackageCheck, Search, Users } from "lucide-react";
import { fmtDateTime, num, type Status } from "@/lib/shared";
import { Card, CardTitle, DataTable, Empty, ErrorState, Loading, PageHeader, Stat, StatusBadge } from "@/components/ui";

const LOOK = [[Users, "blue"], [ClipboardList, "violet"], [Clock, "orange"], [Search, "amber"], [CheckCircle2, "green"], [PackageCheck, "teal"]] as const;

export default function Dashboard() {
  const { data, error, loading, reload } = useApi("admin/dashboard", 10000);
  if (loading) return <Loading rows={4} />;
  if (error || !data) return <ErrorState message={error!} retry={reload} />;
  const r = data.requests;
  const stats: [string, number, string?, string?][] = [
    ["Total Registered Farmers", data.farmers, data.recentFarmers ? "/admin/farmers" : undefined],
    ["Total Selling Requests", r.total, "all"],
    ["Pending Requests", r.pending, "submitted"],
    ["Under Review", r.under_review, "under_review"],
    ["Accepted Requests", r.accepted, "accepted"],
    ["Completed Requests", r.completed, "completed"],
  ];

  const link = "text-[13px] font-bold text-sea";
  const when = (v: string) => new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

  return (
    <div className="space-y-3.5">
      <PageHeader title="Dashboard" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map(([label, value, to], i) => (
          <Stat key={label} label={label} value={num(value)} icon={LOOK[i][0]} tone={LOOK[i][1]}
            href={i === 0 ? to : data.recentRequests ? `/admin/requests?filter=${to}` : undefined} />
        ))}
      </div>

      {data.recentRequests && (data.recentRequests.length === 0 ? <Card><CardTitle>Recent Selling Requests</CardTitle><Empty title="No selling requests yet." /></Card> : (
        <DataTable<any>
          title="Recent Selling Requests"
          action={<Link href="/admin/requests" className={link}>View all</Link>}
          rows={data.recentRequests}
          keyOf={(x) => x.id}
          columns={[
            { label: "Request ID", cell: (x) => <span className="whitespace-nowrap font-extrabold">{x.request_number}</span> },
            { label: "Farmer", cell: (x) => x.farmer_name_snapshot },
            { label: "Mobile", cell: (x) => x.farmer_phone_snapshot },
            { label: "Village", cell: (x) => x.farmer_village_snapshot },
            { label: "Count", cell: (x) => x.prawn_count },
            { label: "Qty KG", cell: (x) => num(x.quantity_kg) },
            { label: "Date", cell: (x) => when(x.created_at) },
            { label: "Status", cell: (x) => <StatusBadge status={x.status as Status} /> },
            { label: "Action", cell: (x) => <Link href={`/admin/requests/${x.id}`} className={link + " whitespace-nowrap"}>View Details</Link> },
          ]}
        />
      ))}

      <div className="grid items-start gap-3.5 xl:grid-cols-3">
        {data.recentFarmers && (
          <Card>
            <CardTitle action={<Link href="/admin/farmers" className={link}>View all</Link>}>New Farmers</CardTitle>
            {data.recentFarmers.length === 0 ? <Empty title="No farmers yet." /> : (
              <ul className="space-y-3">
                {data.recentFarmers.map((x: any) => (
                  <li key={x.id}>
                    <Link href={`/admin/farmers/${x.id}`} className="flex justify-between gap-2.5 text-[13px]">
                      <span className="min-w-0"><span className="block truncate font-extrabold">{x.name}</span><span className="text-xs text-muted">{x.mobile} · {x.village}</span></span>
                      <span className="shrink-0 text-xs text-muted">{when(x.created_at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        <Card>
          <CardTitle action={<Link href="/admin/prices" className={link}>Manage</Link>}>Price Overview</CardTitle>
          <dl className="text-[13px]">
            {[
              ["Active price list", data.price.list ? `${data.price.rows.length} counts live` : "Not published"],
              ["Last price update", data.price.list ? fmtDateTime(data.price.list.published_at) : "–"],
              ["Count categories", data.price.categories],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3.5 border-b border-[#eef2f8] py-2"><dt className="text-muted">{k}</dt><dd className="text-right font-extrabold">{v}</dd></div>
            ))}
          </dl>
        </Card>
        <Card>
          <CardTitle>Recent Activities</CardTitle>
          {data.activity.length === 0 ? <Empty title="No activity yet." /> : (
            <ul className="space-y-3">
              {data.activity.map((a: any) => (
                <li key={a.id} className="flex gap-2.5 text-xs">
                  <span className="mt-1 size-2 shrink-0 rounded-full bg-ocean" aria-hidden />
                  <span><span className="block font-extrabold">{a.summary}</span><span className="text-muted">{fmtDateTime(a.created_at)}</span></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
