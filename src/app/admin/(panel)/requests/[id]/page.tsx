"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Copy, Phone } from "lucide-react";
import { api, changed, useApi, useSubmit } from "@/lib/client";
import { fmtDate, fmtTime, num, STATUS_LABEL, type Status } from "@/lib/shared";
import { Timeline, type Event } from "@/components/Timeline";
import { Alert, btn, Button, Card, CardTitle, Confirm, Details, ErrorState, Loading, PageHeader, StatusBadge, Textarea, useToast } from "@/components/ui";

const ACTIONS: { status: Status; label: string; variant: "secondary" | "success" | "danger" | "primary" }[] = [
  { status: "under_review", label: "Mark as Under Review", variant: "secondary" },
  { status: "contacted", label: "Mark as Contacted", variant: "secondary" },
  { status: "accepted", label: "Accept Request", variant: "success" },
  { status: "rejected", label: "Reject Request", variant: "danger" },
  { status: "completed", label: "Mark as Completed", variant: "primary" },
];

export default function RequestDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: r, error, loading, reload } = useApi(`admin/requests/${id}`, 10000);
  const [target, setTarget] = useState<(typeof ACTIONS)[number] | null>(null);
  const [message, setMessage] = useState("");
  const [remarks, setRemarks] = useState<string | null>(null);
  const f = useSubmit();
  const notes = useSubmit();
  const toast = useToast();
  const loadedId = r?.id;
  useEffect(() => { if (loadedId) changed(); }, [loadedId]); // refresh the "new" badge

  if (loading) return <Loading />;
  if (error || !r) return <ErrorState message={error!} retry={reload} />;
  const text = remarks ?? r.admin_remarks;
  // The number may have changed since the request was sent.
  const moved = r.current_mobile && r.current_mobile !== r.farmer_phone_snapshot;

  return (
    <div className="space-y-4">
      <PageHeader title={r.request_number} back="/admin/requests" sub={`Submitted ${fmtDate(r.created_at)} at ${fmtTime(r.created_at)}`}>
        <StatusBadge status={r.status as Status} />
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardTitle>Farmer Information</CardTitle>
            <div className="mb-3 flex flex-wrap gap-2">
              <a href={`tel:+91${r.farmer_phone_snapshot}`} className={btn("primary")}><Phone className="size-4" aria-hidden /> Contact Farmer: {r.farmer_phone_snapshot}</a>
              <Button variant="secondary" onClick={async () => {
                try { await navigator.clipboard.writeText(r.farmer_phone_snapshot); toast("Number copied"); }
                catch { toast(`Number: ${r.farmer_phone_snapshot}`); }
              }}><Copy className="size-4" aria-hidden /> Copy number</Button>
            </div>
            {moved && <Alert kind="warning">The farmer has since changed their number to <a className="font-bold underline" href={`tel:+91${r.current_mobile}`}>{r.current_mobile}</a>.</Alert>}
            <Details items={[
              ["Full name", r.farmer_name_snapshot], ["Mobile number", r.farmer_phone_snapshot], ["Full address", r.farmer_address_snapshot],
              ["Village", r.farmer_village_snapshot], ["Mandal", r.farmer_mandal_snapshot], ["District", r.farmer_district_snapshot], ["State", r.farmer_state_snapshot],
            ]} />
          </Card>
          <Card>
            <CardTitle>Prawn Information</CardTitle>
            <Details items={[
              ["Prawn count", `${r.prawn_count} Count`], ["Available quantity", `${num(r.quantity_kg)} KG`],
              ["Expected harvesting date", fmtDate(r.expected_harvest_date)], ["Additional message", r.additional_message || "–"],
            ]} />
          </Card>
          <Card>
            <CardTitle>Request Information</CardTitle>
            <Details items={[
              ["Request ID", r.request_number], ["Submission date", fmtDate(r.created_at)], ["Submission time", fmtTime(r.created_at)],
              ["Current status", STATUS_LABEL[r.status as Status]],
            ]} />
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardTitle>Admin Actions</CardTitle>
            {r.next.length === 0 ? (
              <p className="text-sm text-muted">This request is {STATUS_LABEL[r.status as Status].toLowerCase()}. No further status changes are possible.</p>
            ) : (
              <div className="grid gap-2">
                {ACTIONS.filter((a) => r.next.includes(a.status)).map((a) => (
                  <Button key={a.status} variant={a.variant} onClick={() => (f.reset(), setMessage(""), setTarget(a))}>{a.label}</Button>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <CardTitle>Internal admin remarks</CardTitle>
            <Textarea label="Visible to admins only" value={text} maxLength={2000} onChange={(e) => setRemarks(e.target.value)} error={notes.fields.remarks} />
            <Alert>{notes.error}</Alert>
            <Button variant="secondary" className="mt-2" busy={notes.busy} disabled={remarks === null || remarks === r.admin_remarks}
              onClick={() => notes.run(async () => {
                await api(`admin/requests/${id}/remarks`, "PUT", { remarks: text });
                await reload();
                setRemarks(null);
                toast("Remarks saved");
              })}>Save remarks</Button>
          </Card>
          <Card>
            <CardTitle>History</CardTitle>
            <Timeline events={r.events as Event[]} />
          </Card>
        </div>
      </div>
      {target && (
        <Confirm title={`${target.label}?`} confirm="Save update" variant={target.variant === "danger" ? "danger" : "primary"}
          busy={f.busy} error={f.error} onClose={() => setTarget(null)}
          onConfirm={() => f.run(async () => {
            try {
              await api(`admin/requests/${id}/status`, "POST", { status: target.status, message });
              setTarget(null);
              toast("Status updated and farmer notified");
            } finally {
              await reload();
            }
          })}>
          <p>The farmer will be notified that the status is <b>{STATUS_LABEL[target.status]}</b>.</p>
          <Textarea label="Message to the farmer" optional maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} error={f.fields.message} />
        </Confirm>
      )}
    </div>
  );
}
