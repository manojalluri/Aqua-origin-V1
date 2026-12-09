"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, useApi, useSubmit } from "@/lib/client";
import { fmtDate, inr, todayIST } from "@/lib/shared";
import { Alert, Button, Card, Check, Confirm, DataTable, ErrorState, Input, Loading, Modal, PageHeader, useToast } from "@/components/ui";

type Count = { id: number; count: number; is_active: boolean; price: number | null; draft_price: number | null };

export default function UpdatePrices() {
  const { data, error, loading, reload } = useApi("admin/prices");
  const router = useRouter();
  const toast = useToast();
  const f = useSubmit();
  const [values, setValues] = useState<Record<number, string>>({});
  const [validUntil, setValidUntil] = useState("");
  const [notify, setNotify] = useState(true);
  const [dialog, setDialog] = useState<"preview" | "publish" | "discard" | null>(null);
  const loaded = useRef(false);

  // Fill the form once, from the draft if there is one, else from the active list.
  // A background refresh must never overwrite what is being typed.
  useEffect(() => {
    if (!data || loaded.current) return;
    loaded.current = true;
    setValues(Object.fromEntries((data.counts as Count[]).filter((c) => c.is_active).map((c) => {
      const v = data.draft ? c.draft_price : c.price;
      return [c.id, v === null ? "" : String(v)];
    })));
    setValidUntil(data.draft?.valid_until ?? "");
    setNotify(data.notifyDefault);
    const focus = new URLSearchParams(window.location.search).get("count");
    if (focus) setTimeout(() => document.querySelector<HTMLInputElement>(`input[data-count="${focus}"]:not([data-hidden])`)?.focus(), 50);
  }, [data]);

  if (loading) return <Loading rows={4} />;
  if (error || !data) return <ErrorState message={error!} retry={reload} />;

  const counts = (data.counts as Count[]).filter((c) => c.is_active);
  const parsed = (id: number) => (values[id]?.trim() ? Number(values[id]) : null);
  const invalid = counts.filter((c) => { const v = parsed(c.id); return v !== null && !(v > 0 && v <= 100000); });
  const changes = counts.filter((c) => parsed(c.id) !== c.price);
  const filled = counts.filter((c) => parsed(c.id) !== null).length;
  const payload = () => ({ prices: counts.map((c) => ({ countId: c.id, price: parsed(c.id) })), validUntil: validUntil || null });

  const review = (d: "preview" | "publish") => {
    f.reset();
    if (invalid.length) return toast(`Check the price for ${invalid.map((c) => c.count + " Count").join(", ")}`);
    if (d === "publish" && !filled) return toast("Enter at least one price before publishing");
    setDialog(d);
  };

  const diff = (
    <>
      {changes.length === 0 ? (
        <p>No prices differ from the active list. Publishing will confirm the same prices with a new date.</p>
      ) : (
        <table className="w-full text-sm">
          <thead><tr className="border-b border-line text-left text-muted"><th className="py-1">Count</th><th>Now</th><th>New</th></tr></thead>
          <tbody>
            {changes.map((c) => (
              <tr key={c.id} className="border-b border-line">
                <td className="py-1.5 font-semibold">{c.count} Count</td>
                <td>{c.price === null ? "–" : inr(c.price)}</td>
                <td className="font-bold">{parsed(c.id) === null ? "Removed" : inr(parsed(c.id)!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-sm text-muted">{filled} counts in the new list · prices per KG{validUntil ? ` · valid until ${fmtDate(validUntil)}` : ""}</p>
    </>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Update Prices" back="/admin/prices" sub="Enter the price per KG in rupees. Leave a box empty to leave that count out of the list." />
      <DataTable<Count>
        rows={counts}
        keyOf={(c) => c.id}
        columns={[
          { label: "Count", cell: (c) => <span className="font-bold">{c.count} Count</span> },
          { label: "Active price", cell: (c) => (c.price === null ? "–" : inr(c.price)) },
          {
            label: "New price (₹/KG)",
            cell: (c) => (
              <input data-count={c.id} aria-label={`New price for ${c.count} Count`} type="number" inputMode="decimal" min={0} step="0.01"
                className="input max-w-40 text-right font-bold" value={values[c.id] ?? ""} aria-invalid={invalid.includes(c)}
                onWheel={(e) => e.currentTarget.blur()} onChange={(e) => setValues({ ...values, [c.id]: e.target.value })} />
            ),
          },
        ]}
      />
      <Card className="space-y-3">
        <Input label="Valid until" optional type="date" min={todayIST()} value={validUntil} onChange={(e) => setValidUntil(e.target.value)} error={f.fields.validUntil} />
        <Check label="Send a price-update notification to all farmers" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
        <Alert>{f.error}</Alert>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" busy={f.busy && !dialog} onClick={() => f.run(async () => {
            if (invalid.length) throw new Error("Some prices are not valid.");
            await api("admin/prices/draft", "PUT", payload());
            await reload();
            toast("Draft saved. Farmers still see the active prices.");
          })}>Save as Draft</Button>
          <Button variant="secondary" onClick={() => review("preview")}>Preview Changes</Button>
          <Button onClick={() => review("publish")}>Publish Prices</Button>
          {data.draft && <Button variant="ghost" onClick={() => (f.reset(), setDialog("discard"))}>Discard draft</Button>}
        </div>
      </Card>

      {dialog === "preview" && (
        <Modal title="Preview changes" onClose={() => setDialog(null)}>
          {diff}
          <Button className="w-full" variant="secondary" onClick={() => setDialog(null)}>Close preview</Button>
        </Modal>
      )}
      {dialog === "publish" && (
        <Confirm title="Publish these prices?" confirm="Publish now" busy={f.busy} error={f.error} onClose={() => setDialog(null)}
          onConfirm={() => f.run(async () => {
            await api("admin/prices/publish", "POST", { ...payload(), notify });
            toast("Prices published");
            router.push("/admin/prices");
          })}>
          {diff}
          <Alert kind="warning">Farmers will see these prices immediately.{notify ? " They will also be notified." : " No notification will be sent."}</Alert>
        </Confirm>
      )}
      {dialog === "discard" && (
        <Confirm title="Discard draft?" confirm="Discard" variant="danger" busy={f.busy} error={f.error} onClose={() => setDialog(null)}
          onConfirm={() => f.run(async () => {
            await api("admin/prices/draft", "DELETE");
            toast("Draft discarded");
            router.push("/admin/prices");
          })}>
          <p>The saved draft will be removed. The active price list is not affected.</p>
        </Confirm>
      )}
    </div>
  );
}
