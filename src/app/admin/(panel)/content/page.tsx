"use client";
import { useState } from "react";
import { api, useApi, useSubmit } from "@/lib/client";
import { ARTICLE_CATEGORIES, type FeedRow, type Pair } from "@/lib/farm";
import { Alert, Button, Card, CardTitle, Confirm, ErrorState, Input, Loading, PageHeader, Pill, Tabs, Textarea, useToast } from "@/components/ui";

type Article = { id: number; title: string; category: string; body: string; is_published: boolean };
type Data = { content: any; articles: Article[] };
const TABS = ["News", "Advisor answers", "Water colour tips", "Feed charts"] as const;
const BLANK = { id: 0, title: "", category: ARTICLE_CATEGORIES[0] as string, body: "" };

/** Save one content block; the server validates and logs it. */
function useSaveContent() {
  const f = useSubmit();
  const toast = useToast();
  return { ...f, save: (key: string, data: unknown) => f.run(async () => { await api(`admin/content/${key}`, "PUT", { data }); toast("Saved. Farmers see it the next time they open the app."); }) };
}

function Pairs({ id, title, initial }: { id: string; title: string; initial: Pair[] }) {
  const [list, setList] = useState(initial);
  const f = useSaveContent();
  const set = (i: number, patch: Partial<Pair>) => setList(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <div className="space-y-3">
        {list.map((p, i) => (
          <div key={i} className="grid items-start gap-2 md:grid-cols-[14rem_1fr_auto]">
            <Input label="Problem" value={p.title} onChange={(e) => set(i, { title: e.target.value })} />
            <Textarea label="Advice" value={p.text} onChange={(e) => set(i, { text: e.target.value })} />
            <Button variant="ghost" size="sm" className="text-red-700 md:mt-7" onClick={() => setList(list.filter((_, j) => j !== i))}>Remove</Button>
          </div>
        ))}
        {f.error && <Alert>{f.error}</Alert>}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setList([...list, { title: "", text: "" }])}>Add</Button>
          <Button busy={f.busy} onClick={() => f.save(id, list)}>Save</Button>
        </div>
      </div>
    </Card>
  );
}

function Chart({ id, title, heads, initial }: { id: string; title: string; heads: string[]; initial: FeedRow[] }) {
  const [list, setList] = useState(initial);
  const f = useSaveContent();
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2 text-sm">
        {heads.map((h) => <span key={h} className="font-bold text-muted">{h}</span>)}<span />
        {list.map((row, i) => (
          <div key={i} className="contents">
            {(["a", "b", "c"] as const).map((k, n) => (
              <input key={k} aria-label={`${heads[n]}, row ${i + 1}`} value={row[k]} className="h-10 min-w-0 rounded-lg border border-line px-2"
                onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />
            ))}
            <Button variant="ghost" size="sm" onClick={() => setList(list.filter((_, j) => j !== i))}>Remove</Button>
          </div>
        ))}
      </div>
      {f.error && <Alert>{f.error}</Alert>}
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" onClick={() => setList([...list, { a: "", b: "", c: "" }])}>Add row</Button>
        <Button busy={f.busy} onClick={() => f.save(id, list)}>Save</Button>
      </div>
    </Card>
  );
}

function News({ articles, reload }: { articles: Article[]; reload: () => Promise<void> }) {
  const [form, setForm] = useState(BLANK);
  const [remove, setRemove] = useState<Article | null>(null);
  const f = useSubmit();
  const toast = useToast();
  const save = (publish: boolean) =>
    f.run(async () => {
      const { id, ...rest } = form;
      await api(id ? `admin/articles/${id}` : "admin/articles", id ? "PUT" : "POST", { ...rest, publish });
      setForm(BLANK);
      await reload();
      toast(publish ? "Article published" : "Draft saved");
    });
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[2fr_3fr]">
      <Card>
        <CardTitle>{form.id ? "Edit article" : "New article"}</CardTitle>
        <div className="space-y-3">
          <Input label="Headline" value={form.title} error={f.fields.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div>
            <p className="mb-1.5 text-xs font-bold">Category</p>
            <Tabs label="Category" options={ARTICLE_CATEGORIES.map((c) => [c as string, c] as const)} value={form.category} onChange={(category) => setForm({ ...form, category })} />
          </div>
          <Textarea label="Article text" rows={6} value={form.body} error={f.fields.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          {f.error && <Alert>{f.error}</Alert>}
          <div className="flex flex-wrap gap-2">
            <Button busy={f.busy} onClick={() => save(true)}>Publish</Button>
            <Button variant="secondary" busy={f.busy} onClick={() => save(false)}>Save as draft</Button>
            <Button variant="ghost" onClick={() => (f.reset(), setForm(BLANK))}>Clear</Button>
          </div>
        </div>
      </Card>
      <Card>
        <CardTitle>Articles</CardTitle>
        <div className="space-y-3">
          {articles.length === 0 && <p className="text-sm text-muted">No articles yet.</p>}
          {articles.map((a) => (
            <div key={a.id} className="rounded-xl border border-line p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[13px] font-extrabold">{a.title}</p>
                <Pill className={a.is_published ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900"}>{a.is_published ? "Published" : "Draft"}</Pill>
              </div>
              <p className="line-clamp-2 text-xs text-muted">{a.category} · {a.body}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => (f.reset(), setForm({ id: a.id, title: a.title, category: a.category, body: a.body }))}>Edit</Button>
                <Button variant="secondary" size="sm" onClick={() => f.run(async () => { await api(`admin/articles/${a.id}`, "PUT", { title: a.title, category: a.category, body: a.body, publish: !a.is_published }); await reload(); toast(a.is_published ? "Article unpublished" : "Article published"); })}>{a.is_published ? "Unpublish" : "Publish"}</Button>
                <Button variant="warn" size="sm" onClick={() => setRemove(a)}>Delete</Button>
              </div>
            </div>
          ))}
        </div>
      </Card>
      {remove && (
        <Confirm title="Delete article?" confirm="Delete" variant="danger" busy={f.busy} error={f.error} onClose={() => setRemove(null)}
          onConfirm={() => f.run(async () => { await api(`admin/articles/${remove.id}`, "DELETE"); setRemove(null); setForm(BLANK); await reload(); })}>
          <p>“{remove.title}” will be removed from the farmer app.</p>
        </Confirm>
      )}
    </div>
  );
}

export default function Content() {
  const { data, error, loading, reload } = useApi<Data>("admin/content");
  const [tab, setTab] = useState<(typeof TABS)[number]>("News");
  return (
    <>
      <PageHeader title="Farm Content" sub="News, advisor answers, colour tips and feed charts" />
      <div className="mb-3.5"><Tabs label="Content type" options={TABS.map((t) => [t, t] as const)} value={tab} onChange={setTab} /></div>
      {loading ? <Loading /> : error || !data ? <ErrorState message={error!} retry={reload} /> : (
        <>
          {tab === "News" && <News articles={data.articles} reload={reload} />}
          {tab === "Advisor answers" && <Pairs id="advice" title="Advisor answers" initial={data.content.advice} />}
          {tab === "Water colour tips" && <Pairs id="colours" title="Water colour tips" initial={data.content.colours} />}
          {tab === "Feed charts" && (
            <div className="space-y-4">
              <Chart id="shrimpFeed" title="Shrimp feed chart" heads={["Day (DOC)", "Body weight", "Feed per day"]} initial={data.content.shrimpFeed} />
              <Chart id="fishFeed" title="Fish feed chart" heads={["Fish weight", "Stage", "Feed per day"]} initial={data.content.fishFeed} />
            </div>
          )}
        </>
      )}
    </>
  );
}
