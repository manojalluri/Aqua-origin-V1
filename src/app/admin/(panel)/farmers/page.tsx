"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useApi } from "@/lib/client";
import { fmtDate } from "@/lib/shared";
import { Card, DataTable, Empty, ErrorState, Input, Loading, PageHeader, Pagination, Pill, Select } from "@/components/ui";

const unique = (v: string[]) => [...new Map(v.map((x) => [x.toLowerCase(), x])).values()];

export default function Farmers() {
  const [text, setText] = useState("");
  const [f, setF] = useState({ search: "", district: "", mandal: "", village: "", page: 1 });
  useEffect(() => {
    const t = setTimeout(() => setF((x) => (x.search === text ? x : { ...x, search: text, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [text]);
  const qs = new URLSearchParams(Object.entries(f).map(([k, v]) => [k, String(v)])).toString();
  const { data, error, reload } = useApi(`admin/farmers?${qs}`, 20000);
  const [places, setPlaces] = useState<{ district: string; mandal: string; village: string }[]>([]);
  useEffect(() => { if (data) setPlaces(data.places); }, [data]);

  const same = (a: string, b: string) => !b || a.toLowerCase() === b.toLowerCase();
  const districts = unique(places.map((p) => p.district));
  const mandals = unique(places.filter((p) => same(p.district, f.district)).map((p) => p.mandal));
  const villages = unique(places.filter((p) => same(p.district, f.district) && same(p.mandal, f.mandal)).map((p) => p.village));
  const filtered = !!(f.search || f.district || f.mandal || f.village);

  return (
    <>
      <PageHeader title="Farmers" sub="Registered farmers and their requests" />
      <Card className="mb-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <Input label="Search by name or mobile number" type="search" value={text} onChange={(e) => setText(e.target.value)} />
        <Select label="Village" value={f.village} onChange={(e) => setF({ ...f, village: e.target.value, page: 1 })}>
          <option value="">All villages</option>{villages.map((x) => <option key={x}>{x}</option>)}
        </Select>
        <Select label="Mandal" value={f.mandal} onChange={(e) => setF({ ...f, mandal: e.target.value, village: "", page: 1 })}>
          <option value="">All mandals</option>{mandals.map((x) => <option key={x}>{x}</option>)}
        </Select>
        <Select label="District" value={f.district} onChange={(e) => setF({ ...f, district: e.target.value, mandal: "", village: "", page: 1 })}>
          <option value="">All districts</option>{districts.map((x) => <option key={x}>{x}</option>)}
        </Select>
      </Card>
      {error ? <ErrorState message={error} retry={reload} /> : !data ? <Loading /> : data.items.length === 0 ? (
        <Empty title={filtered ? "No farmers match these filters." : "No farmers have registered yet."} />
      ) : (
          <DataTable<any>
            title={`${data.total} farmer${data.total === 1 ? "" : "s"}`}
            footer={<Pagination page={data.page} size={data.size} total={data.total} onPage={(page) => setF({ ...f, page })} />}
            rows={data.items}
            keyOf={(x) => x.id}
            columns={[
              { label: "Farmer", cell: (x) => <span className="font-bold">{x.name}</span> },
              { label: "Mobile", cell: (x) => x.mobile },
              { label: "Village", cell: (x) => x.village },
              { label: "Mandal", cell: (x) => x.mandal },
              { label: "District", cell: (x) => x.district },
              { label: "Registered", cell: (x) => fmtDate(x.created_at) },
              { label: "Status", cell: (x) => <Pill className={x.is_active ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-700"}>{x.is_active ? "Active" : "Deactivated"}</Pill> },
              { label: "Action", cell: (x) => <Link href={`/admin/farmers/${x.id}`} className="text-[13px] font-bold text-sea">View</Link> },
            ]}
          />
      )}
    </>
  );
}
