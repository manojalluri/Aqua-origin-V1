"use client";
import { useState } from "react";
import { CALL_TOPICS } from "@/lib/farm";
import { useApi } from "@/lib/client";
import { fmtDate, num, todayIST } from "@/lib/shared";
import { btn, Button, Card, CardTitle, Empty, ErrorState, Input, Loading, PageHeader } from "@/components/ui";

const daysAgo = (n: number) => todayIST(new Date(Date.now() - n * 86400_000));
type Row = { label: string | number; requests: number; kg: number };

function Bars({ title, rows, name }: { title: string; rows: Row[]; name: (v: Row["label"]) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.requests));
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      {rows.length === 0 ? <Empty title="No requests in this period." /> : (
        <ul className="max-h-96 space-y-2.5 overflow-y-auto">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex justify-between gap-2 text-xs">
                <span className="font-extrabold">{name(r.label)}</span>
                <span className="text-muted">{r.requests} request{r.requests === 1 ? "" : "s"} · {num(r.kg)} KG</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-[#eef2f8]"><div className="bg-brand h-1.5 rounded-full" style={{ width: `${(r.requests / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Reports() {
  const [range, setRange] = useState({ from: daysAgo(29), to: todayIST() });
  const qs = new URLSearchParams(range).toString();
  const { data, error, loading, reload } = useApi(`admin/reports?${qs}`, 30000);
  const invalid = !range.from || !range.to || range.from > range.to;

  const figure = (label: string, value: number, color: string, note?: string) => (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
      <p className={`text-[28px] font-extrabold leading-tight ${color}`}>{num(value)}</p>
      <p className="text-xs font-semibold text-muted">{label}</p>
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  );

  return (
    <div className="space-y-3.5">
      <PageHeader title="Reports" sub="Based on the date each request was submitted" />
      <Card className="flex flex-wrap items-end gap-2.5">
        <Input label="From" type="date" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        <Input label="To" type="date" value={range.to} min={range.from} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        <Button variant="secondary" onClick={() => setRange({ from: daysAgo(6), to: todayIST() })}>Last 7 days</Button>
        <Button variant="secondary" onClick={() => setRange({ from: daysAgo(29), to: todayIST() })}>Last 30 days</Button>
        <Button variant="secondary" onClick={() => setRange({ from: "2020-01-01", to: todayIST() })}>All time</Button>
        {!invalid && <a href={`/api/admin/reports/export?${qs}`} download className={btn("primary") + " ml-auto"}>Export CSV</a>}
      </Card>
      {loading ? <Loading /> : error || !data ? <ErrorState message={error!} retry={reload} /> : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {figure("Registered farmers", data.farmers, "text-navy", `${data.newFarmers} new in period`)}
            {figure("Selling requests", data.requests.total, "text-ocean")}
            {figure("Pending", data.requests.pending, "text-red-700")}
            {figure("Accepted", data.requests.accepted, "text-green-800")}
            {figure("Completed", data.requests.completed, "text-teal-800")}
          </div>
          <div className="grid gap-3.5 lg:grid-cols-3">
            <Bars title="Requests by prawn count" rows={data.byCount} name={(v) => `${v} Count`} />
            <Bars title="Requests by district" rows={data.byDistrict} name={String} />
            <Bars title="Requests by date" rows={data.byDate} name={(v) => fmtDate(String(v))} />
          </div>
          <div className="grid items-start gap-3.5 lg:grid-cols-2">
            <Card>
              <CardTitle>Consultant calls by topic</CardTitle>
              <ul className="space-y-2.5">
                {CALL_TOPICS.map((topic) => {
                  const n = data.callsByTopic.find((x: any) => x.label === topic)?.calls ?? 0;
                  const max = Math.max(1, ...data.callsByTopic.map((x: any) => x.calls));
                  return (
                    <li key={topic}>
                      <div className="flex justify-between gap-2 text-xs"><span className="font-extrabold">{topic}</span><span className="text-muted">{n} call{n === 1 ? "" : "s"}</span></div>
                      <div className="mt-1 h-1.5 rounded-full bg-[#eef2f8]"><div className="bg-brand h-1.5 rounded-full" style={{ width: `${(n / max) * 100}%` }} /></div>
                    </li>
                  );
                })}
              </ul>
            </Card>
            <Card>
              <CardTitle>Farmer app content</CardTitle>
              <dl className="text-[13px]">
                {[["Articles live", data.content.articles], ["Advisor answers", data.guide.answers], ["Feed chart rows", data.guide.feedRows], ["Consultants active", data.content.consultants]].map(([k, v]) => (
                  <div key={k} className="flex justify-between border-b border-[#eef2f8] py-2"><dt className="text-muted">{k}</dt><dd className="font-extrabold">{v}</dd></div>
                ))}
              </dl>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
