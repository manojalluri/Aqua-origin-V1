"use client";
import { useState } from "react";
import { api, useApi, useSubmit } from "@/lib/client";
import { CALL_STATUS_LABEL, type CallStatus } from "@/lib/farm";
import { Alert, Button, DataTable, Details, Empty, ErrorState, Input, Loading, Modal, PageHeader, Pill, Select, Tabs, Textarea, useToast } from "@/components/ui";

type Call = { id: number; topic: string; slot: string; question: string; status: CallStatus; consultant_id: number | null; admin_notes: string; created_at: string; name: string; mobile: string; village: string };
type Consultant = { id: number; name: string; mobile: string; is_active: boolean };
const FILTERS = ["all", "requested", "assigned", "completed", "cancelled"] as const;
const TONE: Record<CallStatus, string> = { requested: "bg-amber-100 text-amber-900", assigned: "bg-sky-100 text-sky-900", completed: "bg-teal-100 text-teal-900", cancelled: "bg-slate-200 text-slate-700" };

export default function Calls() {
  const { data, error, loading, reload } = useApi<{ calls: Call[]; consultants: Consultant[] }>("admin/calls", 15000);
  const [open, setOpen] = useState<Call | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [person, setPerson] = useState({ name: "", mobile: "" });
  const f = useSubmit();
  const add = useSubmit();
  const toast = useToast();

  const save = (status: CallStatus) =>
    f.run(async () => {
      await api(`admin/calls/${open!.id}`, "PUT", { status: status === "requested" && open!.consultant_id ? "assigned" : status, consultantId: open!.consultant_id, notes: open!.admin_notes });
      await reload();
      setOpen(null);
      toast("Call request saved");
    });

  return (
    <>
      <PageHeader title="Consultant Calls" sub="Farmers asking for harvest help" />
      {loading ? <Loading /> : error || !data ? <ErrorState message={error!} retry={reload} /> : (
        <div className="space-y-3.5">
          <Tabs label="Filter by status" value={filter} onChange={setFilter}
            options={FILTERS.map((k) => [k, `${k === "all" ? "All" : CALL_STATUS_LABEL[k]} · ${data.calls.filter((c) => k === "all" || c.status === k).length}`] as const)} />
          <DataTable title="Call requests from farmers" rows={data.calls.filter((c) => filter === "all" || c.status === filter)} keyOf={(c) => c.id}
            footer={data.calls.some((c) => filter === "all" || c.status === filter) ? undefined : <div className="mt-3"><Empty title="No call requests here." /></div>}
            columns={[
              { label: "Farmer", cell: (c) => <span className="font-extrabold">{c.name}</span> },
              { label: "Mobile", cell: (c) => <a className="font-semibold text-sea" href={`tel:+91${c.mobile}`}>{c.mobile}</a> },
              { label: "Village", cell: (c) => c.village },
              { label: "Topic", cell: (c) => c.topic },
              { label: "Best time", cell: (c) => c.slot },
              { label: "Question", cell: (c) => <span className="line-clamp-2 max-w-56 text-muted">{c.question || "-"}</span> },
              { label: "Consultant", cell: (c) => data.consultants.find((x) => x.id === c.consultant_id)?.name ?? "Not assigned" },
              { label: "Status", cell: (c) => <Pill className={TONE[c.status]}>{CALL_STATUS_LABEL[c.status]}</Pill> },
              { label: "Action", cell: (c) => <button type="button" className="font-bold text-sea" onClick={() => (f.reset(), setOpen(c))}>Manage</button> },
            ]} />
          <DataTable title="Harvest consultants" rows={data.consultants} keyOf={(c) => c.id}
            columns={[
              { label: "Name", cell: (c) => <span className="font-extrabold">{c.name}{!c.is_active && " (inactive)"}</span> },
              { label: "Mobile", cell: (c) => c.mobile },
              { label: "Open calls", cell: (c) => data.calls.filter((k) => k.consultant_id === c.id && k.status === "assigned").length },
              { label: "Action", cell: (c) => <Button variant="secondary" size="sm" onClick={() => add.run(async () => { await api(`admin/consultants/${c.id}/toggle`, "POST"); await reload(); })}>{c.is_active ? "Deactivate" : "Activate"}</Button> },
            ]}
            footer={(
              <div className="mt-3 space-y-2">
                {add.error && <Alert>{add.error}</Alert>}
                <form className="grid items-end gap-3 sm:grid-cols-[14rem_14rem_auto]" onSubmit={(e) => { e.preventDefault(); add.run(async () => { await api("admin/consultants", "POST", person); setPerson({ name: "", mobile: "" }); await reload(); toast("Consultant added"); }); }}>
                  <Input label="Consultant name" value={person.name} error={add.fields.name} onChange={(e) => setPerson({ ...person, name: e.target.value })} />
                  <Input label="Mobile number" inputMode="numeric" value={person.mobile} error={add.fields.mobile} onChange={(e) => setPerson({ ...person, mobile: e.target.value })} />
                  <Button type="submit" busy={add.busy} className="justify-self-start">Add consultant</Button>
                </form>
              </div>
            )} />
        </div>
      )}
      {open && data && (
        <Modal title={`Call request · ${open.name}`} onClose={() => setOpen(null)}>
          <div className="space-y-3">
            <Details items={[["Mobile", open.mobile], ["Village", open.village], ["Topic", open.topic], ["Best time", open.slot], ["Question", open.question || "-"], ["Status", CALL_STATUS_LABEL[open.status]]]} />
            <Select label="Consultant" value={open.consultant_id ?? ""} onChange={(e) => setOpen({ ...open, consultant_id: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Not assigned</option>
              {data.consultants.filter((c) => c.is_active || c.id === open.consultant_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Textarea label="Notes (the farmer cannot see these)" value={open.admin_notes} onChange={(e) => setOpen({ ...open, admin_notes: e.target.value })} />
            {f.error && <Alert>{f.error}</Alert>}
            <div className="flex flex-wrap gap-2">
              <Button busy={f.busy} onClick={() => save(open.status)}>Save</Button>
              {(open.status === "requested" || open.status === "assigned") && (
                <>
                  <Button variant="success" busy={f.busy} onClick={() => save("completed")}>Mark completed</Button>
                  <Button variant="secondary" busy={f.busy} onClick={() => save("cancelled")}>Cancel request</Button>
                </>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
