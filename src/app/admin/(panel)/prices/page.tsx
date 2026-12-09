"use client";
import Link from "next/link";
import { useState } from "react";
import { api, useApi, useSubmit } from "@/lib/client";
import { fmtDate, fmtDateTime, inr } from "@/lib/shared";
import { Alert, btn, Button, Card, CardTitle, Confirm, DataTable, Empty, ErrorState, Input, Loading, Modal, PageHeader, Pill, useToast } from "@/components/ui";

type Count = { id: number; count: number; is_active: boolean; price: number | null; previous_price: number | null; changed_at: string | null; has_history: boolean };

export default function Prices() {
  const { data, error, loading, reload } = useApi("admin/prices", 20000);
  const history = useApi("admin/prices/history", 30000);
  const [dialog, setDialog] = useState<{ type: "add" } | { type: "edit" | "toggle"; row: Count } | null>(null);
  const [value, setValue] = useState("");
  const f = useSubmit();
  const toast = useToast();

  if (loading) return <Loading rows={4} />;
  if (error || !data) return <ErrorState message={error!} retry={reload} />;

  const save = (path: string, method: string, body: unknown, msg: string) =>
    f.run(async () => {
      await api(path, method, body);
      await reload();
      setDialog(null);
      toast(msg);
    });

  return (
    <div className="space-y-3.5">
      <PageHeader title="Prawn Price Management" sub="Prices are in ₹ per KG" />

      <p className="text-xs text-muted">{data.list ? `Active list published ${fmtDateTime(data.list.published_at)} by ${data.list.published_by ?? "an administrator"}${data.list.valid_until ? ` · valid until ${fmtDate(data.list.valid_until)}` : ""}` : "No price list has been published yet. Farmers see “prices not available”."}</p>
      {data.draft && <Alert kind="warning">A draft saved {fmtDateTime(data.draft.updated_at)} is not published yet. <Link href="/admin/prices/update" className="font-bold underline">Continue editing</Link></Alert>}

        <DataTable<Count>
          title="Price list"
          action={(
            <span className="flex gap-2">
              <Button variant="secondary" onClick={() => (f.reset(), setValue(""), setDialog({ type: "add" }))}>Add count</Button>
              <Link href="/admin/prices/update" className={btn("accent")}>Update Prices</Link>
            </span>
          )}
          footer={data.counts.length === 0 ? <div className="mt-3"><Empty title="No count categories. Add one to begin." /></div> : undefined}
          rows={data.counts}
          keyOf={(r) => r.id}
          columns={[
            { label: "Prawn Count", cell: (r) => <span className="font-extrabold">{r.count} Count</span> },
            { label: "Current / KG", cell: (r) => (r.price === null ? <span className="text-muted">Not published</span> : <span className="text-[15px] font-extrabold">{inr(r.price)}</span>) },
            { label: "Previous", cell: (r) => <span className="text-muted">{r.previous_price === null ? "–" : inr(r.previous_price)}</span> },
            { label: "Change", cell: (r) => {
              const d = r.price !== null && r.previous_price !== null ? r.price - r.previous_price : 0;
              return <span className={d > 0 ? "font-extrabold text-green-700" : d < 0 ? "font-extrabold text-red-700" : "font-semibold"}>{d > 0 ? `▲ ${inr(d)}` : d < 0 ? `▼ ${inr(-d)}` : "No change"}</span>;
            } },
            { label: "Last Updated", cell: (r) => <span className="text-muted">{r.changed_at ? fmtDate(r.changed_at) : "–"}</span> },
            { label: "Status", cell: (r) => <Pill className={r.is_active ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-700"}>{r.is_active ? "Active" : "Inactive"}</Pill> },
            {
              label: "Actions",
              cell: (r) => (
                <span className="inline-flex flex-wrap justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => (f.reset(), setValue(String(r.count)), setDialog({ type: "edit", row: r }))}>Edit</Button>
                  <Button variant="secondary" size="sm" onClick={() => (f.reset(), setDialog({ type: "toggle", row: r }))}>{r.is_active ? "Deactivate" : "Activate"}</Button>
                </span>
              ),
            },
          ]}
        />

      <Card>
        <CardTitle>Previous price records</CardTitle>
        {history.error ? <ErrorState message={history.error} retry={history.reload} /> : !history.data ? <Loading rows={2} /> : history.data.lists.length === 0 ? (
          <Empty title="No published price lists yet." />
        ) : (
          <ul className="divide-y divide-line">
            {history.data.lists.map((l: any) => (
              <li key={l.id} className="py-2">
                <details>
                  <summary className="flex min-h-9 flex-wrap items-center gap-2 text-sm font-semibold">
                    {fmtDateTime(l.published_at)} <span className="font-normal text-muted">by {l.published_by ?? "–"} · {l.changes.length} change(s)</span>
                    {l.status === "published" && <Pill className="bg-green-100 text-green-800">Current</Pill>}
                  </summary>
                  <ul className="mt-2 grid gap-x-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    {l.prices.map((p: any) => {
                      const c = l.changes.find((x: any) => x.count === p.count);
                      return (
                        <li key={p.count} className="flex justify-between border-b border-line py-1">
                          <span>{p.count} Count</span>
                          <span><span className="font-bold">{inr(p.price)}</span>{c?.from != null && <span className="text-muted"> (was {inr(c.from)})</span>}</span>
                        </li>
                      );
                    })}
                  </ul>
                  {l.changes.filter((c: any) => c.to === null).length > 0 && (
                    <p className="mt-1 text-sm text-muted">Removed from list: {l.changes.filter((c: any) => c.to === null).map((c: any) => `${c.count} Count`).join(", ")}</p>
                  )}
                </details>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {(dialog?.type === "add" || dialog?.type === "edit") && (
        <Modal title={dialog.type === "add" ? "Add count category" : `Edit ${dialog.row.count} Count`} onClose={() => setDialog(null)}>
          {dialog.type === "edit" && dialog.row.has_history ? (
            <Alert kind="info">This count already has published price history, so its number cannot be changed. Deactivate it and add a new count instead.</Alert>
          ) : (
            <form noValidate className="space-y-3" onSubmit={(e) => {
              e.preventDefault();
              const count = value ? Number(value) : undefined;
              if (dialog.type === "add") save("admin/counts", "POST", { count }, "Count added");
              else save(`admin/counts/${dialog.row.id}`, "PATCH", { count }, "Count updated");
            }}>
              <Input label="Count (prawns per KG)" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} error={f.fields.count} />
              <Alert>{f.error}</Alert>
              <Button type="submit" busy={f.busy} className="w-full">Save</Button>
            </form>
          )}
        </Modal>
      )}
      {dialog?.type === "toggle" && (
        <Confirm title={`${dialog.row.is_active ? "Deactivate" : "Activate"} ${dialog.row.count} Count?`} confirm={dialog.row.is_active ? "Deactivate" : "Activate"}
          variant={dialog.row.is_active ? "danger" : "primary"} busy={f.busy} error={f.error} onClose={() => setDialog(null)}
          onConfirm={() => save(`admin/counts/${dialog.row.id}`, "PATCH", { active: !dialog.row.is_active }, "Count updated")}>
          <p>{dialog.row.is_active ? "Farmers will immediately stop seeing this count in prices and in the selling form." : "This count becomes available again. Publish a price for it if needed."}</p>
        </Confirm>
      )}
    </div>
  );
}
