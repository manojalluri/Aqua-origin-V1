"use client";
import { useState } from "react";
import { api, useApi, useSubmit } from "@/lib/client";
import { LANGUAGES } from "@/lib/farm";
import words from "@/lib/words.json";
import { Alert, Button, Card, CardTitle, cx, ErrorState, Loading, PageHeader, Tabs, useToast } from "@/components/ui";

const WORDS = words as Record<string, Record<string, string>>;

function Editor({ code, name, saved, checked }: { code: string; name: string; saved: Record<string, string>; checked: string[] }) {
  const [changes, setChanges] = useState<Record<string, string>>(saved);
  const [done, setDone] = useState(checked);
  const [search, setSearch] = useState("");
  const f = useSubmit();
  const toast = useToast();
  const all = Object.keys(WORDS);
  const list = all.filter((en) => en.toLowerCase().includes(search.toLowerCase()));
  const save = () =>
    f.run(async () => {
      const data = Object.fromEntries(Object.entries(changes).filter(([en, v]) => v.trim() && v !== WORDS[en]?.[code]));
      await api(`admin/content/words_${code}`, "PUT", { data });
      await api(`admin/content/checked_${code}`, "PUT", { data: done });
      toast("Translations saved");
    });
  return (
    <Card>
      <CardTitle action={<Button busy={f.busy} onClick={save}>Save translations</Button>}>{name} wording</CardTitle>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Search English text" placeholder="Search English text" value={search} onChange={(e) => setSearch(e.target.value)} className="input max-w-xs" />
        <span className="text-xs text-muted">{all.length} phrases · {done.length} checked by a native speaker</span>
      </div>
      {f.error && <Alert>{f.error}</Alert>}
      <div className="grid h-[38px] grid-cols-[1fr_1fr_8rem] items-center gap-2 rounded-[10px] bg-mist px-2.5 text-[11px] font-extrabold uppercase tracking-wide text-muted">
        <span>English</span><span>Translation</span><span>Checked</span>
      </div>
      <ul>
        {list.map((en) => {
          const ok = done.includes(en);
          return (
            <li key={en} className="grid grid-cols-[1fr_1fr_8rem] items-center gap-2 border-b border-[#eef2f8] px-2.5 py-1.5">
              <span className="text-[13px] font-extrabold">{en}</span>
              <input aria-label={en} lang={code} value={changes[en] ?? WORDS[en][code]} className="input"
                onChange={(e) => { setChanges({ ...changes, [en]: e.target.value }); setDone(done.filter((x) => x !== en)); }} />
              <button type="button" aria-pressed={ok} aria-label={`${en}: ${ok ? "checked" : "to check"}`} onClick={() => setDone(ok ? done.filter((x) => x !== en) : [...done, en])}
                className={cx("min-h-9 rounded-full border text-xs font-extrabold", ok ? "border-green-300 bg-green-100 text-green-800" : "border-amber-300 bg-amber-100 text-amber-900")}>
                {ok ? "Checked" : "To check"}
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export default function LanguagesPage() {
  const { data, error, loading, reload } = useApi<{ content: any }>("admin/content");
  const [code, setCode] = useState<(typeof LANGUAGES)[number][0]>("te");
  const name = LANGUAGES.find(([c]) => c === code)![1];
  return (
    <>
      <PageHeader title="Languages" sub="Wording used in the farmer app" />
      <div className="mb-3.5"><Tabs label="Language" options={LANGUAGES} value={code} onChange={setCode} /></div>
      {loading ? <Loading /> : error || !data ? <ErrorState message={error!} retry={reload} /> : <Editor key={code} code={code} name={name} saved={data.content[`words_${code}`]} checked={data.content[`checked_${code}`]} />}
    </>
  );
}
