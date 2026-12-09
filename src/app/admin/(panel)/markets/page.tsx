"use client";
import { useEffect, useState } from "react";
import { api, useApi, useSubmit } from "@/lib/client";
import { COUNTS_TIGER, COUNTS_VANNAMEI, MARKETS } from "@/lib/farm";
import { fmtDateTime } from "@/lib/shared";
import { Alert, Button, Card, CardTitle, ErrorState, Loading, PageHeader, useToast } from "@/components/ui";

type Rate = { species: "vannamei" | "tiger"; market: string; count: number; price: number; updated_at: string };

function Grid({ species, rates, saved, ours }: { species: "vannamei" | "tiger"; rates: Rate[]; saved: () => Promise<void>; ours?: { count: number; price: number }[] }) {
  const tiger = species === "tiger";
  const counts = tiger ? COUNTS_TIGER : COUNTS_VANNAMEI;
  const [values, setValues] = useState<Record<string, string>>({});
  const f = useSubmit();
  const toast = useToast();
  useEffect(() => {
    setValues(Object.fromEntries(rates.filter((r) => r.species === species).map((r) => [`${r.market}-${r.count}`, String(r.price)])));
  }, [rates, species]);

  const save = () =>
    f.run(async () => {
      const list = counts.flatMap((count) => MARKETS.map((market) => {
        const v = (values[`${market}-${count}`] ?? "").trim();
        if (v && !(Number(v) > 0)) throw new Error(`Check the price for ${market}, ${count} count.`);
        return { market, count, price: v ? Number(v) : null };
      }));
      await api("admin/markets", "PUT", { species, rates: list });
      await saved();
      toast("Market rates published");
    });
  // Fills the boxes only. Nothing is shown to farmers until it is published.
  const copy = () => setValues(Object.fromEntries((ours ?? []).flatMap((p) => MARKETS.map((m) => [`${m}-${p.count}`, String(p.price)]))));

  return (
    <Card>
      <CardTitle action={(
        <span className="flex flex-wrap gap-2">
          {ours && ours.length > 0 && <Button variant="secondary" onClick={copy}>Copy from our prices</Button>}
          <Button variant="accent" busy={f.busy} onClick={save}>{tiger ? "Publish tiger rates" : "Publish market rates"}</Button>
        </span>
      )}>
        {tiger ? "Tiger prawn rates (₹ per KG)" : "Andhra market rates · Vannamei (₹ per KG)"}
      </CardTitle>
      {f.error && <Alert>{f.error}</Alert>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] border-separate border-spacing-0 text-[13px]">
          <thead className="text-[11px] uppercase tracking-wide text-muted">
            <tr className="text-left"><th className="h-[38px] rounded-l-[10px] bg-mist px-2.5">Count</th>{MARKETS.map((m) => <th key={m} className="bg-mist px-1.5 last:rounded-r-[10px]">{m}</th>)}</tr>
          </thead>
          <tbody>
            {counts.map((c) => (
              <tr key={c}>
                <th className="border-b border-[#eef2f8] px-2.5 text-left font-extrabold">{c} Count</th>
                {MARKETS.map((m) => (
                  <td key={m} className="border-b border-[#eef2f8] px-1.5 py-1.5">
                    <input inputMode="decimal" aria-label={`${m} ${c} count${tiger ? " tiger" : ""}`} value={values[`${m}-${c}`] ?? ""}
                      onChange={(e) => setValues({ ...values, [`${m}-${c}`]: e.target.value })} className="input" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default function Markets() {
  const { data, error, loading, reload } = useApi<{ rates: Rate[]; ours: { count: number; price: number }[] }>("admin/markets");
  const stamp = (species: Rate["species"]) => data?.rates.filter((r) => r.species === species).map((r) => r.updated_at).sort().at(-1);
  return (
    <>
      <PageHeader title="Market & Tiger Rates" sub="Rates farmers compare in price history" />
      <div className="space-y-3.5">
        <Alert kind="warning">Farmers see these beside your Aqua Origin buying price. Enter only rates you have actually collected. Leave a box empty to hide that rate.</Alert>
        {loading ? <Loading /> : error || !data ? <ErrorState message={error!} retry={reload} /> : (
          <>
            <Grid species="vannamei" rates={data.rates} saved={reload} ours={data.ours} />
            <div className="grid items-start gap-3.5 xl:grid-cols-[3fr_2fr]">
              <Grid species="tiger" rates={data.rates} saved={reload} />
              <Card>
                <CardTitle>Publishing record</CardTitle>
                {(["vannamei", "tiger"] as const).map((s) => (
                  <div key={s} className="border-b border-[#eef2f8] py-2 text-xs">
                    <p className="font-extrabold">{s === "tiger" ? "Tiger prawn rates" : "Vannamei market rates"}</p>
                    <p className="text-muted">{stamp(s) ? `Last changed ${fmtDateTime(stamp(s)!)}` : "Nothing published yet"}</p>
                  </div>
                ))}
              </Card>
            </div>
          </>
        )}
      </div>
    </>
  );
}
