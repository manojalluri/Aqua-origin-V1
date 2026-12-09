// Pond records are private: they are stored only on this phone and never uploaded.
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { day, iso, money, num } from "../format";
import { useApp } from "../nav";
import { BackTitle, Button, C, Card, Chips, Field, Grid, H1, H2, Muted, Note, Pill, Result, Row, Screen, T } from "../ui";

type Log = { date: string; feed: number; air?: number; colour: string; medicine: string; cost: number; note: string };
type Test = { date: string; ph: string; oxygen: string; ammonia: string; salinity: string; temp: string };
type Harvest = { date: string; kg: number; count: number; price: number };
type Cycle = { closed: string; cost: number; income: number };
type Pond = { id: number; name: string; acres: number; date: string; seed: number; seedCost: number; logs: Log[]; tests: Test[]; harvests: Harvest[]; cycles: Cycle[] };

const KEY = "ao_ponds_v1";
const n = (v: string) => (Number(v) > 0 ? Number(v) : 0);
const cost = (p: Pond, feedRate: number) => p.seedCost + p.logs.reduce((a, l) => a + l.cost + l.feed * feedRate, 0);
const income = (p: Pond) => p.harvests.reduce((a, h) => a + h.kg * h.price, 0);
export const docOf = (date: string) => Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 86400000));
const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && v <= iso(new Date());

export function usePonds() {
  const [ponds, setPonds] = useState<Pond[]>();
  const [feedRate, setRate] = useState("");
  const [key, setKey] = useState("");
  useEffect(() => {
    (async () => {
      const k = `${KEY}_${(await AsyncStorage.getItem("ao_account")) ?? ""}`;
      const v = await AsyncStorage.getItem(k);
      const d = v ? JSON.parse(v) : {};
      setKey(k); setPonds(d.ponds ?? []); setRate(d.feedRate ?? "");
    })().catch(() => setPonds([]));
  }, []);
  const save = (next: Pond[], rate = feedRate) => {
    setPonds(next); setRate(rate);
    if (key) AsyncStorage.setItem(key, JSON.stringify({ ponds: next, feedRate: rate })).catch(() => {});
  };
  return { ponds, feedRate, save };
}

export function Ponds() {
  const app = useApp();
  const { ponds, feedRate, save } = usePonds();
  const [open, setOpen] = useState(0);
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<"log" | "water" | "harvest" | "profit">("log");
  const [form, setForm] = useState<Record<string, string>>({});
  const [colour, setColour] = useState("Light green");
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  if (!ponds) return <Screen><H1>{app.t("My Ponds")}</H1><Muted>Loading…</Muted></Screen>;

  const reset = () => { setForm({}); setMessage(undefined); };
  const field = (k: string, label: string, numeric = true) => (
    <Field key={k} label={label} keyboardType={numeric ? "decimal-pad" : "default"} value={form[k] ?? ""} onChangeText={(v) => { setForm({ ...form, [k]: v }); setMessage(undefined); }} />
  );
  const fail = (text: string) => setMessage({ ok: false, text });
  const done = (text: string) => { setForm({}); setMessage({ ok: true, text }); };
  const pond = ponds.find((p) => p.id === open);
  const update = (p: Pond, text: string) => { save(ponds.map((x) => (x.id === p.id ? p : x))); done(text); };
  const note = message ? <Note kind={message.ok ? "ok" : "error"}>{message.text}</Note> : null;
  const today = iso(new Date());
  const about = (p: Pond) => `${p.acres} acres · ${num(p.seed)} seed`;

  if (adding)
    return (
      <Screen>
        <BackTitle title="Add a pond" onBack={() => { setAdding(false); reset(); }} />
        <Card>
          {field("name", "Pond name", false)}
          <Grid cols={2} gap={10}>
            {[field("acres", "Size (acres)"), <Field key="date" label="Stocking date" placeholder="YYYY-MM-DD" value={form.date ?? today} onChangeText={(v) => setForm({ ...form, date: v })} />]}
          </Grid>
          <Grid cols={2} gap={10}>{[field("seed", "Seed count"), field("seedCost", "Seed cost (₹)")]}</Grid>
          {note}
          <Button label="Save pond" onPress={() => {
            const date = form.date ?? today;
            if (!form.name?.trim() || !n(form.acres) || !n(form.seed) || !n(form.seedCost) || !validDate(date)) return fail("Fill every field. The date is YYYY-MM-DD and not in the future.");
            const p: Pond = { id: Date.now(), name: form.name.trim(), acres: n(form.acres), date, seed: n(form.seed), seedCost: n(form.seedCost), logs: [], tests: [], harvests: [], cycles: [] };
            save([...ponds, p]); setAdding(false); reset();
          }} />
          <Button label="Cancel" kind="link" onPress={() => { setAdding(false); reset(); }} />
        </Card>
      </Screen>
    );

  if (!pond)
    return (
      <Screen>
        <H1>{app.t("My Ponds")}</H1>
        {ponds.length === 0 ? <Card><Muted>Add your first pond to keep feed, water and harvest records.</Muted></Card> : ponds.map((p) => (
          <Card key={p.id} label={`Open ${p.name}`} onPress={() => { setOpen(p.id); setTab("log"); reset(); }} style={{ paddingVertical: 16, gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <T s={16} w={800}>{p.name}</T>
              <Pill text={`Day ${docOf(p.date)}`} bg="#cffafe" ink="#0e7490" />
            </View>
            <Muted>{about(p)}</Muted>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <T w={700}>Spent {money(Math.round(cost(p, n(feedRate))))}</T>
              <T w={800} c={C.primary}>Open pond</T>
            </View>
          </Card>
        ))}
        <Button label="Add a pond" onPress={() => { setAdding(true); reset(); }} />
        <Muted>Pond records stay on this device and are not uploaded.</Muted>
      </Screen>
    );

  const spent = cost(pond, n(feedRate));
  const earned = income(pond);
  const feedKg = pond.logs.reduce((a, l) => a + l.feed, 0);
  const medicine = pond.logs.reduce((a, l) => a + l.cost, 0);
  const latest = pond.tests[0];
  return (
    <Screen>
      <BackTitle title={pond.name} sub={`${about(pond)} · Day ${docOf(pond.date)}`} onBack={() => { setOpen(0); reset(); }} />
      <Chips cols={4} options={[["log", "Daily log"], ["water", "Water"], ["harvest", "Harvest"], ["profit", "Profit"]] as const} value={tab} onChange={(v) => { setTab(v); reset(); }} />
      {tab === "log" ? (
        <>
          <Card>
            <H2>Daily log for today</H2>
            <Grid cols={2} gap={10}>{[field("feed", "Feed (KG)"), field("air", "Aerator hours")]}</Grid>
            <T s={12} w={700}>Water colour</T>
            <Chips options={["Light green", "Dark green", "Brown", "Clear"].map((c) => [c, app.t(c)] as const)} value={colour} onChange={setColour} />
            <Grid cols={2} gap={10}>{[field("medicine", "Medicine used", false), field("cost", "Medicine cost (₹)")]}</Grid>
            {field("note", "Observations", false)}
            {note}
            <Button label="Save log" onPress={() => {
              if (!n(form.feed) && !form.note?.trim() && !form.medicine?.trim()) return fail("Enter the feed, a medicine or an observation.");
              if (n(form.air) > 24) return fail("Aerator hours cannot be more than 24.");
              update({ ...pond, logs: [{ date: today, feed: n(form.feed), air: n(form.air), colour, medicine: form.medicine ?? "", cost: n(form.cost), note: form.note ?? "" }, ...pond.logs] }, "Log saved.");
            }} />
          </Card>
          {pond.logs.map((l, i) => (
            <Card key={i} style={{ gap: 4 }}>
              <T w={800}>{day(l.date)}</T>
              <Muted>{[`Feed ${num(l.feed)} KG`, l.air ? `Aerators ${l.air} h` : "", l.colour, l.medicine, l.note].filter(Boolean).join(" · ")}</Muted>
            </Card>
          ))}
        </>
      ) : null}
      {tab === "water" ? (
        <>
          <Card>
            <H2>New water test</H2>
            <Grid cols={2} gap={10}>{[field("ph", "pH"), field("oxygen", "Oxygen (mg/L)"), field("ammonia", "Ammonia (mg/L)"), field("salinity", "Salinity (ppt)"), field("temp", "Temperature (°C)")]}</Grid>
            {note}
            <Button label="Save water test" onPress={() => {
              const keys = ["ph", "oxygen", "ammonia", "salinity", "temp"];
              if (!keys.some((k) => form[k]?.trim())) return fail("Enter at least one reading.");
              if (keys.some((k) => form[k]?.trim() && !(Number(form[k]) >= 0))) return fail("Readings must be numbers.");
              update({ ...pond, tests: [{ date: today, ph: form.ph ?? "", oxygen: form.oxygen ?? "", ammonia: form.ammonia ?? "", salinity: form.salinity ?? "", temp: form.temp ?? "" }, ...pond.tests] }, "Water test saved.");
            }} />
          </Card>
          {latest ? (
            <Card>
              <H2>Latest test · {day(latest.date)}</H2>
              <View>
                {([["pH", latest.ph, 7.5, 8.5], ["Oxygen", latest.oxygen, 4, 99], ["Ammonia", latest.ammonia, 0, 0.1], ["Salinity", latest.salinity, 10, 25], ["Temperature", latest.temp, 28, 32]] as const).filter((x) => x[1] !== "").map(([label, v, lo, hi]) => {
                  const state = Number(v) < lo ? "Low" : Number(v) > hi ? "High" : "OK";
                  return (
                    <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.rowLine }}>
                      <T c={C.muted}>{label}</T>
                      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}><T w={800}>{v}</T><Pill s={11} text={state} bg={state === "OK" ? C.greenBg : "#fee2e2"} ink={state === "OK" ? C.green : C.red} /></View>
                    </View>
                  );
                })}
              </View>
            </Card>
          ) : null}
        </>
      ) : null}
      {tab === "harvest" ? (
        <>
          <Card>
            <H2>Harvest</H2>
            <Grid cols={2} gap={10}>{[field("kg", "Quantity (KG)"), field("count", "Count per KG")]}</Grid>
            <Grid cols={2} gap={10}>{[field("size", "Size (grams)"), field("price", "Price received (₹/KG)")]}</Grid>
            {note}
            <Button label="Save harvest" onPress={() => {
              const count = n(form.count) || (n(form.size) ? Math.round(1000 / n(form.size)) : 0);
              if (!n(form.kg) || !count || !n(form.price)) return fail("Enter quantity, count or size, and price.");
              update({ ...pond, harvests: [{ date: today, kg: n(form.kg), count, price: n(form.price) }, ...pond.harvests] }, "Harvest saved.");
            }} />
          </Card>
          {pond.harvests.map((h, i) => (
            <Card key={i} style={{ gap: 4 }}>
              <T w={800}>{day(h.date)} · {num(h.kg)} KG · {h.count} Count</T>
              <Muted>{money(h.price)} per KG · {money(Math.round(h.kg * h.price))}</Muted>
            </Card>
          ))}
        </>
      ) : null}
      {tab === "profit" ? (
        <>
          <Card>
            <H2>This crop</H2>
            <View>
              <Row label="Seed" value={money(Math.round(pond.seedCost))} />
              <Row label={`Feed (${num(feedKg)} KG)`} value={money(Math.round(feedKg * n(feedRate)))} />
              <Row label="Medicine" value={money(Math.round(medicine))} />
              <Row label="Total spent" value={money(Math.round(spent))} />
              <Row label="Harvest income" value={money(Math.round(earned))} />
            </View>
            <Result label={earned >= spent ? "Profit" : "Loss"} value={money(Math.round(Math.abs(earned - spent)))} />
            <Field label="Your feed price (₹ per KG)" keyboardType="decimal-pad" value={feedRate} onChangeText={(v) => save(ponds, v)} />
            {note}
            <Button label="Close this crop cycle" kind="outline" onPress={() => {
              if (!pond.harvests.length) return fail("Record the harvest before closing this crop.");
              update({ ...pond, cycles: [{ closed: today, cost: spent, income: earned }, ...pond.cycles], date: today, seed: 0, seedCost: 0, logs: [], tests: [], harvests: [] }, "Crop closed. Add the new seed to start again.");
            }} />
          </Card>
          {!pond.seed ? (
            <Card>
              <H2>Start the next crop</H2>
              <Grid cols={2} gap={10}>{[field("seed", "Seed count"), field("seedCost", "Seed cost (₹)")]}</Grid>
              <Button label="Start crop" onPress={() => (n(form.seed) && n(form.seedCost) ? update({ ...pond, seed: n(form.seed), seedCost: n(form.seedCost), date: today }, "New crop started.") : fail("Enter seed count and cost."))} />
            </Card>
          ) : null}
          {pond.cycles.map((c, i) => (
            <Card key={i}>
              <H2>Crop closed {day(c.closed)}</H2>
              <View><Row label="Cost" value={money(Math.round(c.cost))} /><Row label="Income" value={money(Math.round(c.income))} /><Row label={c.income >= c.cost ? "Profit" : "Loss"} value={money(Math.round(Math.abs(c.income - c.cost)))} /></View>
            </Card>
          ))}
          <Button label="Sell this harvest to Aqua Origin" onPress={() => app.go("sell")} />
        </>
      ) : null}
    </Screen>
  );
}
