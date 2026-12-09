"use client";
import { useEffect, useState } from "react";
import { api, useApi, useSubmit } from "@/lib/client";
import { Alert, Button, Card, CardTitle, ErrorState, Input, Loading, PageHeader, Textarea, useToast } from "@/components/ui";
import { can, type SessionUser, todayIST } from "@/lib/shared";

const PLACES = { Penumantra: [16.55, 81.62], Bhimavaram: [16.54, 81.52], Nellore: [14.44, 79.99], Kakinada: [16.99, 82.25] } as const;
const sky = (code: number) => (code === 0 ? "Sunny" : code < 3 ? "Partly cloudy" : code === 3 ? "Cloudy" : code < 50 ? "Fog" : code < 70 ? "Rain" : code < 80 ? "Snow" : code < 95 ? "Showers" : "Thunderstorm");
type Forecast = { weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; time: string[] };
const nextDays = () => Array.from({ length: 5 }, (_, i) => todayIST(new Date(Date.now() + i * 86400_000)));
const label = (d: string, i: number) => (i === 0 ? "Today, " : "") + new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { ...(i ? { weekday: "short" } : {}), day: "numeric", month: "short", timeZone: "UTC" });

function Advice({ initial }: { initial: { note: string; days?: { date: string; text: string }[] } }) {
  const dates = nextDays();
  const [place, setPlace] = useState<keyof typeof PLACES>("Penumantra");
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState<Record<string, string>>(Object.fromEntries((initial.days ?? []).map((d) => [d.date, d.text])));
  const f = useSubmit();
  const toast = useToast();
  useEffect(() => {
    let live = true;
    setForecast(null); setFailed(false);
    const [lat, lon] = PLACES[place];
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=Asia%2FKolkata&forecast_days=5&daily=weather_code,temperature_2m_max,temperature_2m_min`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => live && setForecast(d.daily))
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [place]);
  const publish = () => f.run(async () => {
    await api("admin/content/pondAdvice", "PUT", { data: { note: "", days: dates.map((date) => ({ date, text: text[date] ?? "" })) } });
    toast("Pond advice published");
  });

  return (
    <Card>
      <CardTitle action={(
        <span className="flex flex-wrap items-center gap-2">
          <select aria-label="Forecast town" value={place} onChange={(e) => setPlace(e.target.value as keyof typeof PLACES)} className="input" style={{ width: "auto" }}>
            {Object.keys(PLACES).map((p) => <option key={p}>{p}</option>)}
          </select>
          <Button variant="accent" busy={f.busy} onClick={publish}>Publish advice</Button>
        </span>
      )}>Pond advice for the next 5 days</CardTitle>
      {failed && <Alert kind="warning">The forecast could not be loaded. You can still write and publish advice.</Alert>}
      {f.error && <Alert>{f.error}</Alert>}
      <div className="overflow-x-auto">
        <div className="min-w-[40rem]">
          <div className="grid h-[38px] grid-cols-[9rem_9rem_6rem_1fr] items-center gap-2 rounded-[10px] bg-mist px-2.5 text-[11px] font-extrabold uppercase tracking-wide text-muted">
            <span>Day</span><span>Forecast</span><span>Temp</span><span>Advice to farmers</span>
          </div>
          {dates.map((d, i) => {
            const k = forecast?.time.indexOf(d) ?? -1;
            return (
              <div key={d} className="grid grid-cols-[9rem_9rem_6rem_1fr] items-center gap-2 border-b border-[#eef2f8] px-2.5 py-1.5 text-[13px]">
                <span className="font-extrabold">{label(d, i)}</span>
                <span>{k >= 0 ? sky(forecast!.weather_code[k]) : "–"}</span>
                <span>{k >= 0 ? `${Math.round(forecast!.temperature_2m_max[k])}° / ${Math.round(forecast!.temperature_2m_min[k])}°` : "–"}</span>
                <input aria-label={`Advice for ${label(d, i)}`} maxLength={200} value={text[d] ?? ""} onChange={(e) => setText({ ...text, [d]: e.target.value })} className="input" />
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-xs text-muted">Weather data by Open-Meteo.com</p>
    </Card>
  );
}

function Moon({ initial }: { initial: { amavasya: string; pournami: string; amavasyaDate?: string; pournamiDate?: string } }) {
  const [d, setD] = useState({ amavasyaDate: "", pournamiDate: "", ...initial });
  const f = useSubmit();
  const toast = useToast();
  return (
    <Card>
      <CardTitle>Moon days (check against the panchangam)</CardTitle>
      <div className="space-y-3">
        <Input label="Next Amavasya" type="date" hint="Leave empty to use the app's estimate." value={d.amavasyaDate} onChange={(e) => setD({ ...d, amavasyaDate: e.target.value })} />
        <Textarea label="Advice for Amavasya" rows={2} value={d.amavasya} onChange={(e) => setD({ ...d, amavasya: e.target.value })} />
        <Input label="Next Pournami" type="date" value={d.pournamiDate} onChange={(e) => setD({ ...d, pournamiDate: e.target.value })} />
        <Textarea label="Advice for Pournami" rows={2} value={d.pournami} onChange={(e) => setD({ ...d, pournami: e.target.value })} />
        {f.error && <Alert>{f.error}</Alert>}
        <Button busy={f.busy} onClick={() => f.run(async () => { await api("admin/content/moon", "PUT", { data: d }); toast("Moon days saved"); })}>Save moon days</Button>
      </div>
    </Card>
  );
}

function Warning() {
  const [d, setD] = useState({ title: "", body: "" });
  const f = useSubmit();
  const toast = useToast();
  return (
    <Card>
      <CardTitle>Send a weather warning</CardTitle>
      <form noValidate className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        if (!window.confirm("Send this warning to all farmers now?")) return;
        f.run(async () => {
          await api("admin/notifications", "POST", { ...d, category: "weather", audience: "all", targetIds: [], publish: true, banner: true });
          setD({ title: "", body: "" });
          toast("Warning sent to all farmers");
        });
      }}>
        <Input label="Title" maxLength={120} value={d.title} error={f.fields.title} onChange={(e) => setD({ ...d, title: e.target.value })} />
        <Textarea label="Message" value={d.body} error={f.fields.body} onChange={(e) => setD({ ...d, body: e.target.value })} />
        <Alert>{f.error}</Alert>
        <Button type="submit" variant="accent" busy={f.busy}>Send to all farmers</Button>
      </form>
    </Card>
  );
}

export default function WeatherPage() {
  const { data, error, loading, reload } = useApi<{ content: any }>("admin/content");
  const me = useApi<{ user: SessionUser }>("admin/me");
  return (
    <>
      <PageHeader title="Weather & Moon Days" sub="Pond advice, warnings and tithi dates" />
      {loading ? <Loading /> : error || !data ? <ErrorState message={error!} retry={reload} /> : (
        <div className="space-y-3.5">
          <Advice initial={data.content.pondAdvice} />
          <div className="grid items-start gap-3.5 lg:grid-cols-2">
            <Moon initial={data.content.moon} />
            {me.data && can(me.data.user, "notifications") && <Warning />}
          </div>
        </div>
      )}
    </>
  );
}
