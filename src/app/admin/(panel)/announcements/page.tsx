"use client";
import { useState } from "react";
import { api, useApi, useSubmit } from "@/lib/client";
import { CATEGORIES, CATEGORY_LABEL, fmtDateTime, type Category } from "@/lib/shared";
import { Alert, Button, Card, CardTitle, Check, Confirm, Empty, ErrorState, Input, Loading, PageHeader, Pill, Tabs, Textarea, useToast } from "@/components/ui";

type Item = {
  id: number; title: string; body: string; category: Category; audience: "all" | "selected"; target_ids: number[];
  status: "draft" | "published" | "archived"; is_system: boolean; banner: boolean; published_at: string | null; updated_at: string; delivered: number; read: number;
};
type Form = { id?: number; title: string; body: string; category: Category; audience: "all" | "selected"; targetIds: number[]; published: boolean; banner: boolean };
const BLANK: Form = { title: "", body: "", category: "announcement", audience: "all", targetIds: [], published: false, banner: false };

function Recipients({ selected, onChange }: { selected: number[]; onChange: (ids: number[]) => void }) {
  const [search, setSearch] = useState("");
  const [initial] = useState(selected.join(","));
  const { data, error } = useApi(`admin/recipients?${new URLSearchParams({ search, ids: initial })}`);
  return (
    <fieldset>
      <Input label="Find farmers (name, mobile or village)" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-line px-3 py-1">
        {error ? <p className="py-2 text-sm text-red-700">{error}</p> : !data ? <p className="py-2 text-sm text-muted">Loading…</p> :
          data.items.length === 0 ? <p className="py-2 text-sm text-muted">No farmers found.</p> :
          data.items.map((u: any) => (
            <Check key={u.id} label={`${u.name} · ${u.mobile} · ${u.village}`} checked={selected.includes(u.id)}
              onChange={(e) => onChange(e.target.checked ? [...selected, u.id] : selected.filter((x) => x !== u.id))} />
          ))}
      </div>
      <p className="mt-1 text-sm text-muted">{selected.length} selected</p>
    </fieldset>
  );
}

export default function Announcements() {
  const { data, error, loading, reload } = useApi<{ items: Item[] }>("admin/notifications", 20000);
  const [form, setForm] = useState<Form>(BLANK);
  const [confirm, setConfirm] = useState<{ type: "publish" } | { type: "delete" | "archive"; item: Item } | null>(null);
  const f = useSubmit();
  const toast = useToast();

  const save = (publish: boolean) =>
    f.run(async () => {
      const { id, published, ...rest } = form;
      try {
        await api(id ? `admin/notifications/${id}` : "admin/notifications", id ? "PUT" : "POST", { ...rest, publish });
      } finally {
        setConfirm(null);
      }
      await reload();
      setForm(BLANK);
      toast(published ? "Announcement updated" : publish ? "Announcement published" : "Draft saved");
    });

  const edit = (n: Item) => {
    f.reset();
    setForm({ id: n.id, title: n.title, body: n.body, category: n.category, audience: n.audience, targetIds: n.target_ids, published: n.status === "published", banner: n.banner });
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <PageHeader title="Notifications & Announcements" sub="Send updates to farmers" />
      <div className="grid items-start gap-3.5 xl:grid-cols-[2fr_3fr]">
        <Card>
          <CardTitle>{form.id ? "Edit announcement" : "New announcement"}</CardTitle>
          <div className="space-y-3">
            <Input label="Title" maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={f.fields.title} />
            <Textarea label="Description" rows={4} maxLength={2000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} error={f.fields.body} />
            <div>
              <p className="mb-1.5 text-xs font-bold">Category</p>
              <Tabs label="Category" options={CATEGORIES.map((c) => [c, CATEGORY_LABEL[c]] as const)} value={form.category} onChange={(category) => setForm({ ...form, category })} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-bold">Target audience</p>
              {form.published ? <p className="text-sm text-muted">The audience cannot change after publishing.</p> : (
                <Tabs label="Target audience" options={[["all", "All farmers"], ["selected", "Selected farmers"]] as const} value={form.audience} onChange={(audience) => setForm({ ...form, audience })} />
              )}
            </div>
            {form.audience === "selected" && !form.published && <Recipients selected={form.targetIds} onChange={(targetIds) => setForm({ ...form, targetIds })} />}
            {f.fields.targetIds && <p className="text-sm font-medium text-red-700">{f.fields.targetIds}</p>}
            <div className="rounded-[10px] border border-line bg-mist/60 px-3 py-1 font-bold">
              <Check label={<span className="text-[13px]">Show as a banner on the farmer home screen</span>} checked={form.banner} onChange={(e) => setForm({ ...form, banner: e.target.checked })} />
            </div>
            <Alert>{f.error}</Alert>
            <div className="flex flex-wrap gap-2">
              {form.published ? (
                <Button busy={f.busy} onClick={() => save(false)}>Save changes</Button>
              ) : (
                <>
                  <Button onClick={() => setConfirm({ type: "publish" })}>Publish now</Button>
                  <Button variant="secondary" busy={f.busy} onClick={() => save(false)}>Save as draft</Button>
                </>
              )}
              <Button variant="ghost" onClick={() => (f.reset(), setForm(BLANK))}>Clear</Button>
            </div>
          </div>
        </Card>
        <Card>
          <CardTitle>Announcements</CardTitle>
          {loading ? <Loading /> : error || !data ? <ErrorState message={error!} retry={reload} /> : data.items.length === 0 ? (
            <Empty title="No announcements yet." />
          ) : (
            <ul className="space-y-3">
              {data.items.map((n) => (
                <li key={n.id} className="rounded-xl border border-line p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-[13px] font-extrabold">{n.title}</p>
                    <Pill className={n.status === "published" ? "bg-green-100 text-green-800" : n.status === "draft" ? "bg-amber-100 text-amber-900" : "bg-slate-200 text-slate-700"}>
                      {n.status[0].toUpperCase() + n.status.slice(1)}
                    </Pill>
                  </div>
                  <p className="mt-1 line-clamp-2 whitespace-pre-line text-[13px] text-muted">{n.body}</p>
                  <p className="mt-1 text-xs text-muted">
                    {CATEGORY_LABEL[n.category]} · {n.audience === "all" ? "All farmers" : `${n.target_ids.length} selected farmer(s)`} ·{" "}
                    {n.published_at ? fmtDateTime(n.published_at) : `Saved ${fmtDateTime(n.updated_at)}`}
                    {n.published_at && ` · Delivered ${n.delivered}, read ${n.read}`}
                    {n.is_system && " · Automatic"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {!n.is_system && n.status !== "archived" && <Button variant="secondary" size="sm" onClick={() => edit(n)}>{n.status === "draft" ? "Edit / publish" : "Edit"}</Button>}
                    {n.status === "published" && <Button variant="secondary" size="sm" onClick={() => (f.reset(), setConfirm({ type: "archive", item: n }))}>Archive</Button>}
                    <Button variant="warn" size="sm" onClick={() => (f.reset(), setConfirm({ type: "delete", item: n }))}>Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {confirm?.type === "publish" && (
        <Confirm title="Publish announcement?" confirm="Publish" busy={f.busy} onClose={() => setConfirm(null)} onConfirm={() => save(true)}>
          <p>This will be sent to {form.audience === "all" ? "all active farmers" : `${form.targetIds.length} selected farmer(s)`} immediately.</p>
        </Confirm>
      )}
      {(confirm?.type === "delete" || confirm?.type === "archive") && (
        <Confirm title={confirm.type === "delete" ? "Delete announcement?" : "Archive announcement?"} confirm={confirm.type === "delete" ? "Delete" : "Archive"}
          variant={confirm.type === "delete" ? "danger" : "primary"} busy={f.busy} error={f.error} onClose={() => setConfirm(null)}
          onConfirm={() => f.run(async () => {
            const { type, item } = confirm;
            await api(type === "delete" ? `admin/notifications/${item.id}` : `admin/notifications/${item.id}/archive`, type === "delete" ? "DELETE" : "POST");
            await reload();
            setConfirm(null);
            toast(type === "delete" ? "Deleted" : "Archived");
          })}>
          <p>&ldquo;{confirm.item.title}&rdquo; will be removed from farmers&rsquo; notifications.{confirm.type === "delete" ? " This cannot be undone." : " It stays in your records."}</p>
        </Confirm>
      )}
    </>
  );
}
