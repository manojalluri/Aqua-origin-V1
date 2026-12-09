import { ReactNode, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, ScrollViewInstance, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { LinearGradient } from "expo-linear-gradient";
import jpeg from "jpeg-js";
import { api, useApi, useSubmit } from "../api";
import { ART } from "../art";
import { day, iso, money, num } from "../format";
import { advise, dailyFeed, expectedWeight, feedRate, moonOn, nearestCount, Pair, waterColour } from "../logic";
import { useApp } from "../nav";
import { Art, BackTitle, Button, C, Card, Chips, Field, Gate, Grid, H2, Icon, inputStyle, Muted, Note, PATH, Pill, Result, Row, Screen, T, TEAL } from "../ui";
import { PLACES, Place, sky, useWeather } from "../weather";
import { MoonDisc, PriceData } from "./home";
import { docOf, usePonds } from "./ponds";

type Farm = {
  content: {
    advice: Pair[]; colours: Pair[]; shrimpFeed: { a: string; b: string; c: string }[]; fishFeed: { a: string; b: string; c: string }[];
    moon: { amavasya: string; pournami: string; amavasyaDate?: string; pournamiDate?: string };
    pondAdvice: { note: string; days?: { date: string; text: string }[] };
  };
  articles: { id: number; title: string; category: string; body: string; updated_at: string }[];
};
const useFarm = () => useApi<Farm>("farmer/farm");
const num0 = (v: string) => Math.max(0, Number(v) || 0);

/** Reads the average colour of the middle of a photo, on the phone. The photo is not uploaded. */
async function photoColour(uri: string) {
  const image = await ImageManipulator.manipulate(uri).resize({ width: 40, height: 40 }).renderAsync();
  const out = await image.saveAsync({ format: SaveFormat.JPEG, base64: true, compress: 0.9 });
  const text = atob(out.base64!.replace(/^data:[^,]+,/, ""));
  const bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
  const { data, width, height } = jpeg.decode(bytes, { useTArray: true });
  const sum = [0, 0, 0];
  let count = 0;
  for (let y = Math.floor(height / 4); y < (height * 3) / 4; y++)
    for (let x = Math.floor(width / 4); x < (width * 3) / 4; x++, count++)
      for (let k = 0; k < 3; k++) sum[k] += data[(y * width + x) * 4 + k];
  return waterColour(sum[0] / count, sum[1] / count, sum[2] / count);
}

export function Advisor() {
  const app = useApp();
  const farm = useFarm();
  const prices = useApi<PriceData>("farmer/prices");
  const { ponds } = usePonds();
  const hello = { me: false, text: "Namaste. Pick a pond problem below or type your question." };
  const [chat, setChat] = useState<{ me: boolean; text: string }[]>([hello]);
  const [ask, setAsk] = useState("");
  const [colour, setColour] = useState("Light green");
  const [photo, setPhoto] = useState("");
  const [pondId, setPondId] = useState(0);
  const [weight, setWeight] = useState("18");
  const log = useRef<ScrollViewInstance>(null);

  const priceText = (q: string) => {
    const list = prices.data?.prices ?? [];
    if (!list.length) return "I cannot see the current prices. Please check the Prices tab.";
    const m = q.match(/\d+/);
    const one = m && list.find((p) => p.count === Number(m[0]));
    return one ? `Aqua Origin price for ${one.count} Count is ${money(one.price)} per KG.` : "Current prices: " + list.map((p) => `${p.count} Count ${money(p.price)}`).join(", ") + ".";
  };
  const send = (text: string) => {
    const q = text.trim().slice(0, 300);
    if (!q || !farm.data) return;
    setChat((c) => [...c, { me: true, text: q }, { me: false, text: advise(q, farm.data!.content.advice, farm.data!.content.colours, priceText) }].slice(-40));
    setAsk("");
  };
  const choosePhoto = async () => {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
      if (picked.canceled) return;
      setPhoto("Checking the photo…");
      const found = await photoColour(picked.assets[0].uri);
      if (found) setColour(found);
      setPhoto(found ? `This photo looks ${found.toLowerCase()}. Change it below if that is wrong.` : "The colour is not clear from this photo. Choose it below.");
    } catch {
      setPhoto("That photo could not be read. Choose the colour below.");
    }
  };
  const pond = ponds?.find((p) => p.id === pondId) ?? ponds?.[0];
  const feed = pond && pond.seed && num0(weight) ? dailyFeed(pond.seed, num0(weight)) : 0;

  return (
    <Screen>
      <BackTitle title="Aqua Advisor" />
      <Note>Ready-made general advice. No AI is connected yet, and it cannot diagnose disease.</Note>
      <Gate data={farm.data} error={farm.error} retry={farm.reload}>
        {() => (
          <>
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <H2>Ask about your pond</H2>
                {chat.length > 1 ? <Button label="Clear chat" kind="link" onPress={() => setChat([hello])} /> : null}
              </View>
              <ScrollView ref={log} nestedScrollEnabled style={{ maxHeight: 300 }} contentContainerStyle={{ gap: 8 }} onContentSizeChange={() => log.current?.scrollToEnd()}>
                {chat.map((m, i) => (
                  <View key={i} style={{ alignSelf: m.me ? "flex-end" : "flex-start", maxWidth: "90%", backgroundColor: m.me ? C.primary : "#f4f7fd", borderWidth: 1, borderColor: m.me ? C.primary : C.line, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 13 }}>
                    <T c={m.me ? "#fff" : C.ink} lh={1.5}>{m.text}</T>
                  </View>
                ))}
              </ScrollView>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput accessibilityLabel="Type your question" placeholder="Type your question" placeholderTextColor="#7b8f93" value={ask} onChangeText={setAsk} onSubmitEditing={() => send(ask)} returnKeyType="send" style={[inputStyle, { flex: 1, width: undefined, minWidth: 0 }]} />
                <Pressable accessibilityRole="button" accessibilityLabel="Send question" onPress={() => send(ask)} style={{ width: 48, height: 46, borderRadius: 12, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" }}>
                  <Icon d={PATH.send} color="#fff" />
                </Pressable>
              </View>
              <T s={12} w={700} c={C.muted}>Common problems</T>
              <Chips options={farm.data!.content.advice.map((a) => [a.title, a.title] as const)} value="" onChange={send} />
            </Card>
            <Card>
              <H2>Water colour analysis</H2>
              <Pressable accessibilityRole="button" accessibilityLabel="Take or choose a pond photo" onPress={choosePhoto} style={{ minHeight: 48, borderRadius: 14, borderWidth: 2, borderStyle: "dashed", borderColor: "#7cc9c6", backgroundColor: C.tint, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <Icon d={PATH.camera} size={18} />
                <T w={800} c={C.primary}>Take or choose a pond photo</T>
              </Pressable>
              {photo ? <T s={12} w={800} c={C.primary}>{photo}</T> : null}
              <Chips options={farm.data!.content.colours.map((c) => [c.title, app.t(c.title)] as const)} value={colour} onChange={setColour} />
              <T lh={1.5}>{farm.data!.content.colours.find((c) => c.title === colour)?.text}</T>
            </Card>
          </>
        )}
      </Gate>
      <Card>
        <H2>Daily feed plan</H2>
        {pond ? (
          <>
            <Chips options={ponds!.map((p) => [p.id, p.name] as const)} value={pond.id} onChange={setPondId} />
            <Field label="Average shrimp weight now (g)" keyboardType="decimal-pad" value={weight} onChangeText={setWeight} />
            <View>
              <Row label="Pond" value={pond.name} />
              <Row label="Day of culture" value={String(docOf(pond.date))} />
              <Row label="Feed per day" value={feed ? `${num(Math.round(feed))} KG` : "-"} />
            </View>
            <Muted>A starting guide that assumes 80% survival. Adjust it by your check trays.</Muted>
          </>
        ) : (
          <>
            <Muted>Add a pond to see its daily feed plan.</Muted>
            <Button label="Add a pond" kind="outline" onPress={() => app.go("ponds")} />
          </>
        )}
      </Card>
      <Button label="Contact a harvest consultant" onPress={() => app.go("consultant")} />
    </Screen>
  );
}

const START = { acres: "1.5", doc: "68", seed: "150000", survival: "80", weight: "18", rate: "2.5", w1: "18", s1: "80", w2: "22", s2: "77", e2: "90000", w3: "26", s3: "73", e3: "190000" };

export function Calculators() {
  const farm = useFarm();
  const prices = useApi<PriceData>("farmer/prices");
  const [tab, setTab] = useState<"feed" | "yield" | "compare" | "chart">("feed");
  const [kind, setKind] = useState<"shrimpFeed" | "fishFeed">("shrimpFeed");
  const [v, setV] = useState(START);
  const n = (k: keyof typeof v) => num0(v[k]);
  const f = (k: keyof typeof v, label: string) => <Field key={k} label={label} keyboardType="decimal-pad" value={v[k]} onChangeText={(x) => setV({ ...v, [k]: x })} />;
  const pair = (a: ReactNode, b: ReactNode) => <Grid cols={2} gap={10}>{[a, b]}</Grid>;
  const biomass = (survival: number, weight: number) => (n("seed") * Math.min(survival, 100) / 100 * weight) / 1000;
  const now = biomass(n("survival"), n("weight"));
  const daily = dailyFeed(n("seed"), n("weight"), Math.min(n("survival"), 100), n("rate") || feedRate(n("weight")));

  const list = prices.data?.prices ?? [];
  const plans = ([["Harvest now", n("w1"), n("s1"), 0], ["Plan B", n("w2"), n("s2"), n("e2")], ["Plan C", n("w3"), n("s3"), n("e3")]] as const).map(([name, w, s, extra]) => {
    const count = w ? Math.round(1000 / w) : 0;
    const near = list.find((p) => p.count === nearestCount(count, list.map((x) => x.count)));
    const kg = biomass(s, w);
    return { name, kg, near, value: near ? kg * near.price - extra : 0 };
  });
  const best = Math.max(...plans.map((p) => p.value));

  return (
    <Screen>
      <BackTitle title="Calculators" />
      <Chips cols={4} options={[["feed", "Feed"], ["yield", "Yield"], ["compare", "Compare"], ["chart", "Feed chart"]] as const} value={tab} onChange={setTab} />
      {tab === "feed" ? (
        <Card>
          {pair(f("acres", "Pond size (acres)"), f("doc", "Day of culture (DOC)"))}
          {pair(f("seed", "Seed stocked"), f("survival", "Survival (%)"))}
          {pair(f("weight", "Average weight (g)"), f("rate", "Feed rate (% of weight)"))}
          <Result label="Feed per day" value={`${num(Math.round(daily))} KG`} sub={`About ${num(Math.round(daily * 2.5) / 10)} KG in each of 4 meals. Adjust by check tray.`} />
          <View>
            <Row label="Stocking per sq. metre" value={n("acres") ? `${Math.round(n("seed") / (n("acres") * 4047))} shrimp` : "-"} />
            <Row label="Expected weight at this DOC" value={`About ${expectedWeight(n("doc")).toFixed(1)} g (guide)`} />
          </View>
        </Card>
      ) : null}
      {tab === "yield" ? (
        <Card>
          {pair(f("seed", "Seed stocked"), f("survival", "Survival (%)"))}
          {f("weight", "Average weight (g)")}
          <Result label="Expected harvest" value={`${num(Math.round(now))} KG`} sub={n("weight") ? `About ${Math.round(1000 / n("weight"))} count per KG` : undefined} />
        </Card>
      ) : null}
      {tab === "compare" ? (
        <>
          <Card>
            <H2>Compare harvest plans</H2>
            {f("seed", "Seed stocked")}
            {pair(f("w1", "Now: weight (g)"), f("s1", "Now: survival (%)"))}
            {pair(f("w2", "Plan B: weight (g)"), f("s2", "Plan B: survival (%)"))}
            {f("e2", "Plan B: extra cost (₹)")}
            {pair(f("w3", "Plan C: weight (g)"), f("s3", "Plan C: survival (%)"))}
            {f("e3", "Plan C: extra cost (₹)")}
          </Card>
          {list.length === 0 ? <Note>Plans cannot be valued until Aqua Origin publishes prices.</Note> : plans.map((p) => {
            const top = p.value === best && best > 0;
            return (
              <View key={p.name} style={{ borderRadius: 16, borderWidth: 2, borderColor: top ? "#4ade80" : C.line, backgroundColor: top ? "#ecfdf3" : "#fff", paddingVertical: 12, paddingHorizontal: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <T s={14} w={800}>{p.name}</T>
                  <Muted>{num(Math.round(p.kg))} KG at {p.near ? `${p.near.count} count, ${money(p.near.price)}` : "-"}</Muted>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <T s={17} w={800}>{money(Math.round(p.value))}</T>
                  {top ? <T s={11} w={800} c={C.green}>Best value</T> : null}
                </View>
              </View>
            );
          })}
          <Muted>Value after extra cost, at today&apos;s price for the nearest listed count.</Muted>
        </>
      ) : null}
      {tab === "chart" ? (
        <Gate data={farm.data} error={farm.error} retry={farm.reload}>
          {() => {
            const head = kind === "shrimpFeed" ? ["Day (DOC)", "Body weight", "Feed per day"] : ["Fish weight", "Stage", "Feed per day"];
            return (
              <>
                <Chips options={[["shrimpFeed", "Shrimp"], ["fishFeed", "Fish"]] as const} value={kind} onChange={setKind} />
                <Card style={{ gap: 0 }}>
                  <View style={{ flexDirection: "row", gap: 6, paddingBottom: 8 }}>{head.map((h, i) => <T key={h} s={11} w={800} c={C.primary} style={{ flex: 1, textAlign: i === 2 ? "right" : "left" }}>{h}</T>)}</View>
                  {farm.data!.content[kind].map((r, i) => (
                    <View key={i} style={{ flexDirection: "row", gap: 6, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.rowLine }}>
                      <T w={700} style={{ flex: 1 }}>{r.a}</T><T style={{ flex: 1 }}>{r.b}</T><T w={800} style={{ flex: 1, textAlign: "right" }}>{r.c}</T>
                    </View>
                  ))}
                  <Muted>General guide only. Follow your feed maker&apos;s chart and your check trays.</Muted>
                </Card>
              </>
            );
          }}
        </Gate>
      ) : null}
    </Screen>
  );
}

export function Weather() {
  const farm = useFarm();
  const w = useWeather();
  const tips = farm.data?.content.pondAdvice;
  return (
    <Screen onRefresh={() => { w.reload(); farm.reload(); }}>
      <BackTitle title="Weather" />
      {tips?.note ? <Note>{tips.note}</Note> : null}
      <Chips options={(Object.keys(PLACES) as Place[]).map((p) => [p, p] as const)} value={w.place} onChange={w.setPlace} />
      <Gate data={w.data} error={w.error} retry={w.reload}>
        {() => {
          const { current, daily } = w.data;
          return (
            <>
              <LinearGradient colors={TEAL} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 18, gap: 12 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <View>
                    <T w={700} c="#fff">{w.place} · Today</T>
                    <T s={38} w={800} c="#fff">{Math.round(current.temperature_2m)}°</T>
                    <T c="#fff">{sky(current.weather_code)}</T>
                  </View>
                  <Art xml={ART.cloudBig} width={96} height={96} />
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {[["Rain", `${daily.precipitation_probability_max[0] ?? 0}%`], ["Wind", `${Math.round(current.wind_speed_10m)} km/h`], ["Humidity", `${current.relative_humidity_2m}%`]].map(([k, v]) => (
                    <View key={k} style={{ flex: 1 }}><T s={12} c="#fff" center>{k}</T><T s={12} w={800} c="#fff" center>{v}</T></View>
                  ))}
                </View>
              </LinearGradient>
              {daily.time.map((t: string, i: number) => {
                const tip = tips?.days?.find((d) => d.date === t)?.text;
                return (
                  <Card key={t}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <T s={14} w={800}>{i === 0 ? "Today, " : ""}{new Date(`${t}T00:00:00`).toLocaleDateString("en-IN", i === 0 ? { day: "numeric", month: "short" } : { weekday: "short", day: "numeric", month: "short" })}</T>
                        <Muted>{sky(daily.weather_code[i])} · rain {daily.precipitation_probability_max[i] ?? 0}%</Muted>
                      </View>
                      <T s={18} w={800}>{Math.round(daily.temperature_2m_max[i])}° / {Math.round(daily.temperature_2m_min[i])}°</T>
                    </View>
                    {tip ? <T s={12} w={700} c={C.primary}>{tip}</T> : null}
                  </Card>
                );
              })}
              <Muted>Weather data by Open-Meteo.com</Muted>
            </>
          );
        }}
      </Gate>
    </Screen>
  );
}

type Plan = { date: string; kind: "Stocking" | "Harvest" };

export function Moon() {
  const farm = useFarm();
  const today = new Date();
  const [picked, setPicked] = useState(today.getDate());
  const [plans, setPlans] = useState<Plan[]>([]);
  const [key, setKey] = useState("");
  useEffect(() => {
    (async () => {
      const k = `ao_plans_${(await AsyncStorage.getItem("ao_account")) ?? ""}`;
      const v = await AsyncStorage.getItem(k);
      setKey(k);
      if (v) setPlans(JSON.parse(v));
    })().catch(() => {});
  }, []);
  const save = (next: Plan[]) => { setPlans(next); if (key) AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {}); };

  const year = today.getFullYear(), month = today.getMonth();
  const cells: (number | null)[] = [...Array(new Date(year, month, 1).getDay()).fill(null), ...Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const content = farm.data?.content.moon;
  // A date confirmed by the admin wins over the estimate.
  const mark = (date: Date) => {
    const d = iso(date);
    if (content?.amavasyaDate?.slice(0, 7) === d.slice(0, 7)) { if (content.amavasyaDate === d) return "NEW"; } else if (moonOn(date).n === 30) return "NEW";
    if (content?.pournamiDate?.slice(0, 7) === d.slice(0, 7)) { if (content.pournamiDate === d) return "FULL"; } else if (moonOn(date).n === 15) return "FULL";
    return "";
  };
  const date = new Date(year, month, picked);
  const moon = moonOn(date);
  const advice = !content ? "" : moon.n >= 28 || moon.n <= 2 ? content.amavasya : moon.n >= 13 && moon.n <= 17 ? content.pournami : "A normal day. Follow your usual feed and aeration, and watch the check trays.";
  const add = (kind: Plan["kind"]) => { const d = iso(date); if (!plans.some((p) => p.date === d && p.kind === kind)) save([...plans, { date: d, kind }].sort((a, b) => a.date.localeCompare(b.date))); };

  return (
    <Screen>
      <BackTitle title="Moon Days" />
      <Card>
        <T s={15} w={800} center>{today.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</T>
        <Grid cols={7} gap={3}>{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <T key={d} s={10} w={800} c={C.muted} center>{d}</T>)}</Grid>
        <Grid cols={7} gap={3}>
          {cells.map((n, i) => {
            if (!n) return <View key={i} style={{ height: 44 }} />;
            const m = mark(new Date(year, month, n));
            const on = n === picked;
            return (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Day ${n}${m ? `, ${m} moon` : ""}`} accessibilityState={{ selected: on }} onPress={() => setPicked(n)}
                style={{ height: 44, borderRadius: 10, borderWidth: 1.5, borderColor: on ? C.primary : m ? "#fcd34d" : C.line, backgroundColor: on ? C.primary : m ? "#fef9c3" : "#fff", alignItems: "center", justifyContent: "center" }}>
                <T w={800} c={on ? "#fff" : C.ink}>{n}</T>
                {m ? <T s={8} w={800} c={on ? "#fff" : C.ink}>{m}</T> : null}
              </Pressable>
            );
          })}
        </Grid>
      </Card>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <MoonDisc date={date} size={34} />
          <View><T s={15} w={800}>{date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</T><T c={C.muted}>{moon.tithi}</T></View>
        </View>
        {advice ? <T lh={1.5}>{advice}</T> : null}
        <Grid cols={2} gap={10}>
          {[<Button key="s" label="Plan stocking" kind="outline" height={46} onPress={() => add("Stocking")} />, <Button key="h" label="Plan harvest" height={46} onPress={() => add("Harvest")} />]}
        </Grid>
      </Card>
      {plans.map((p, i) => (
        <Card key={`${p.date}-${p.kind}`}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <T w={800}>{p.kind} planned · {day(p.date)}</T>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${p.kind} plan`} onPress={() => save(plans.filter((_, j) => j !== i))} style={{ minHeight: 44, justifyContent: "center" }}><T s={12} w={800} c={C.red}>Remove</T></Pressable>
          </View>
        </Card>
      ))}
      <Muted>Tithi is estimated from the moon&apos;s age. Check your panchangam before fixing dates.</Muted>
    </Screen>
  );
}

export function News() {
  const farm = useFarm();
  const [open, setOpen] = useState(0);
  const [tag, setTag] = useState("All");
  return (
    <Screen onRefresh={farm.reload}>
      <BackTitle title="Aqua News" />
      <Chips cols={4} options={["All", "Pond care", "Biosecurity", "Harvest"].map((x) => [x, x] as const)} value={tag} onChange={setTag} />
      <Gate data={farm.data} error={farm.error} retry={farm.reload}>
        {() => {
          const items = farm.data!.articles.filter((a) => tag === "All" || a.category.toLowerCase() === tag.toLowerCase());
          return items.length === 0 ? <Card><Muted>No articles have been published here yet.</Muted></Card> : (
            <>
              {items.map((a) => (
                <Card key={a.id} label={a.title} onPress={() => setOpen(open === a.id ? 0 : a.id)} style={{ gap: 6 }}>
                  <T s={11} w={800} c={C.coralDark}>{a.category}</T>
                  <T s={14} w={800}>{a.title}</T>
                  {open === a.id ? <T c={C.body} lh={1.5}>{a.body}</T> : null}
                  <T s={12} w={800} c={C.primary}>{open === a.id ? "Close" : "Read"}</T>
                </Card>
              ))}
            </>
          );
        }}
      </Gate>
    </Screen>
  );
}

const CALL: Record<string, string> = { requested: "Requested", assigned: "Consultant assigned", completed: "Completed", cancelled: "Cancelled" };

export function Consultant() {
  const calls = useApi<{ items: any[] }>("farmer/calls", 20000);
  const [topic, setTopic] = useState("Harvest timing");
  const [slot, setSlot] = useState("Morning");
  const [question, setQuestion] = useState("");
  const [sent, setSent] = useState(false);
  const f = useSubmit();
  return (
    <Screen onRefresh={calls.reload}>
      <BackTitle title="Harvest Consultant" />
      <Card>
        <H2>What do you need help with?</H2>
        <Chips options={["Harvest timing", "Price offer", "Transport", "Pond problem"].map((x) => [x, x] as const)} value={topic} onChange={setTopic} />
        <H2>Best time to call</H2>
        <Chips cols={3} options={["Morning", "Afternoon", "Evening"].map((x) => [x, x] as const)} value={slot} onChange={setSlot} />
        <Field label="Your question (optional)" value={question} onChangeText={(v) => { setQuestion(v); setSent(false); }} maxLength={500} />
        {f.error ? <Note kind="error">{f.error}</Note> : null}
        {sent ? <Note kind="ok">Request sent. We will phone you.</Note> : null}
        <Button label="Request a call" busy={f.busy} onPress={() => f.run(async () => { await api("farmer/calls", "POST", { topic, slot, question }); setQuestion(""); setSent(true); await calls.reload(); })} />
      </Card>
      {(calls.data?.items ?? []).map((c) => (
        <Card key={c.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
            <T w={800} style={{ flex: 1 }}>{c.topic} · {c.slot}</T>
            <Pill s={11} text={CALL[c.status]} bg="#fef9c3" ink="#854d0e" />
          </View>
          <Muted>{day(c.created_at)}{c.question ? ` · ${c.question}` : ""}</Muted>
        </Card>
      ))}
    </Screen>
  );
}
