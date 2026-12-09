"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { api, changed, useApi, useSubmit } from "@/lib/client";
import { fmtDate, fmtDateTime, num, type Status } from "@/lib/shared";
import { Timeline, type Event } from "@/components/Timeline";
import { Button, Card, CardTitle, Confirm, Details, ErrorState, Loading, PageHeader, StatusBadge, useToast } from "@/components/ui";

export default function RequestDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: r, error, loading, reload } = useApi(`farmer/requests/${id}`, 15000);
  const [confirm, setConfirm] = useState(false);
  const f = useSubmit();
  const toast = useToast();

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title={r?.request_number ?? "Request"} back="/requests">
        {r && <StatusBadge status={r.status as Status} />}
      </PageHeader>
      {loading ? <Loading /> : error || !r ? <ErrorState message={error!} retry={reload} /> : (
        <>
          <Card>
            <CardTitle>Prawn details</CardTitle>
            <Details items={[
              ["Prawn count", `${r.prawn_count} Count`], ["Available quantity", `${num(r.quantity_kg)} KG`],
              ["Expected harvest date", fmtDate(r.expected_harvest_date)], ["Submitted", fmtDateTime(r.created_at)],
              ["Your message", r.additional_message || "–"],
            ]} />
          </Card>
          <Card>
            <CardTitle>Progress</CardTitle>
            <Timeline events={r.events as Event[]} />
          </Card>
          <Card>
            <CardTitle>Details sent with this request</CardTitle>
            <Details items={[
              ["Name", r.farmer_name_snapshot], ["Mobile", r.farmer_phone_snapshot],
              ["Address", `${r.farmer_address_snapshot}\n${r.farmer_village_snapshot}, ${r.farmer_mandal_snapshot}\n${r.farmer_district_snapshot}, ${r.farmer_state_snapshot}`],
            ]} />
          </Card>
          {r.cancellable && (
            <Button variant="secondary" className="w-full text-red-700" onClick={() => (f.reset(), setConfirm(true))}>Cancel this request</Button>
          )}
        </>
      )}
      {confirm && (
        <Confirm title="Cancel request?" confirm="Cancel request" variant="danger" busy={f.busy} error={f.error} onClose={() => setConfirm(false)}
          onConfirm={() => f.run(async () => {
            try {
              await api(`farmer/requests/${id}/cancel`, "POST");
              setConfirm(false);
              toast("Request cancelled");
            } finally {
              changed();
            }
          })}>
          <p>Aqua Origin will no longer act on this request.</p>
        </Confirm>
      )}
    </div>
  );
}
