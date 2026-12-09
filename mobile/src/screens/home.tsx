import { ReactNode, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import Slider from "@react-native-community/slider";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Path } from "react-native-svg";
import { useApi } from "../api";
import { ART } from "../art";
import { dateTime, day, money, num, iso } from "../format";
import { moonOn, moonShape, nextTithi } from "../logic";
import { useApp } from "../nav";
import { Art, Button, C, Card, Gate, Grid, H2, Icon, Muted, Note, ORANGE, PATH, Pill, Row, Screen, SHADOW, T, TEAL } from "../ui";
import { sky, useWeather } from "../weather";

export type Price = { count_id: number; count: number; price: number; previous_price: number | null; just_updated: boolean };
export type PriceData = { list: null | { published_at: string; valid_until: string | null; expired: boolean; today: boolean }; prices: Price[] };
export const change = (p: Price) => (p.just_updated && p.previous_price !== null ? p.price - p.previous_price : 0);
export const LOOK = {
  up: { bg: "#ecfdf3", line: "#4ade80", ink: "#166534", chip: "#166534", chipInk: "#fff", arrow: "M12 19V5M5 12l7-7 7 7" },
  down: { bg: "#fef2f2", line: "#f87171", ink: "#b91c1c", chip: "#b91c1c", chipInk: "#fff", arrow: "M12 5v14M5 12l7 7 7-7" },
  same: { bg: "#fff", line: C.line, ink: C.ink, chip: "#eef2f8", chipInk: "#475569", arrow: "M5 12h14" },
};
export const look = (d: number) => LOOK[d > 0 ? "up" : d < 0 ? "down" : "same"];
export const STEPS = ["submitted", "under_review", "contacted", "accepted", "completed"];
const SHORT = ["Sent", "Review", "Called", "Accepted", "Done"];
export const STATUS: Record<string, string> = { submitted: "Submitted", under_review: "Under Review", contacted: "Contacted", accepted: "Accepted", rejected: "Rejected", completed: "Completed", cancelled: "Cancelled" };

const TOOLS: [string, string, string, keyof typeof ART][] = [
  ["ponds", "My ponds", "Logs and profit", "tPonds"], ["advisor", "Advisor", "Water help", "tAdvisor"], ["calculators", "Calculators", "Feed and yield", "tCalc"],
  ["weather", "Weather", "Next 5 days", "tWeather"], ["moon", "Moon days", "Tithi calendar", "tMoon"], ["news", "Aqua news", "Tips and articles", "tNews"],
  ["prices", "Price history", "Andhra markets", "tHistory"], ["consultant", "Consultant", "Harvest help", "tConsult"], ["language", "Language", "8 languages", "tLang"],
];
const HOW = ["Check today’s price for your count", "Send your quantity and harvest date", "Our team contacts you and updates the status"];

export const MoonDisc = ({ date, size, back = "#1e293b" }: { date: Date; size: number; back?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 28 28"><Circle cx={14} cy={14} r={13} fill={back} /><Path d={moonShape(date)} fill="#fde68a" /></Svg>
);

function Sheet({ title, sub, icon, onClose, children }: { title: string; sub: string; icon: ReactNode; onClose: () => void; children: ReactNode }) {
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(6,47,58,0.55)" }}>
        <Pressable accessibilityLabel="Close details" style={{ flex: 1, minHeight: 60 }} onPress={onClose} />
        <ScrollView style={{ flexGrow: 0, maxHeight: "88%", backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28 }} contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 18, paddingBottom: 30, gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            {icon}
            <View style={{ flex: 1 }}><T s={19} w={800}>{title}</T><Muted>{sub}</Muted></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: "#e2e8f0", alignItems: "center", justifyContent: "center" }}>
              <Icon d={PATH.close} size={18} color={C.navy} weight={2.6} />
            </Pressable>
          </View>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}
const Fact = ({ k, v }: { k: string; v: string }) => (
  <View style={{ flex: 1, borderRadius: 14, backgroundColor: C.tint, paddingVertical: 10, paddingHorizontal: 6, alignItems: "center", gap: 2 }}>
    <T s={11} w={700} c={C.muted} center>{k}</T><T s={14} w={800} center>{v}</T>
  </View>
);
const PondTip = ({ text }: { text: string }) => (
  <>
    <H2 s={14}>For your pond</H2>
    <Note>{text}</Note>
  </>
);
const clock = (v: string) => { const [h, m] = v.slice(11, 16).split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

export function Home() {
  const app = useApp();
  const home = useApi<{ prices: PriceData; announcements: any[] }>("farmer/home", 30000);
  const requests = useApi<{ items: any[] }>("farmer/requests", 30000);
  const farm = useApi<any>("farmer/farm");
  const weather = useWeather();
  const [sheet, setSheet] = useState<"" | "weather" | "moon">("");
  const [hidden, setHidden] = useState(0);
  const [count, setCount] = useState(0);
  const [qty, setQty] = useState(2000);

  const today = new Date();
  const moon = moonOn(today);
  const amavasya = farm.data?.content.moon.amavasyaDate ? new Date(farm.data.content.moon.amavasyaDate + "T00:00:00") : nextTithi(today, 30);
  const pournami = farm.data?.content.moon.pournamiDate ? new Date(farm.data.content.moon.pournamiDate + "T00:00:00") : nextTithi(today, 15);
  const shortDay = (d: Date | null) => (d ? day(d).replace(/ \d{4}$/, "") : "-");
  const w = weather.data;
  const todayNote = farm.data?.content.pondAdvice.days?.find((d: { date: string }) => d.date === iso(today))?.text || farm.data?.content.pondAdvice.note;
  const todayCard = { flex: 1, backgroundColor: "#fff", borderWidth: 1, borderColor: "#dcecea", borderRadius: 20, boxShadow: SHADOW, paddingTop: 10, paddingBottom: 8, paddingLeft: 10, paddingRight: 8, gap: 7 } as const;

  return (
    <Screen onRefresh={() => { home.reload(); requests.reload(); farm.reload(); weather.reload(); }}>
      <Gate data={home.data} error={home.error} retry={home.reload}>
        {() => {
          const { prices, announcements } = home.data!;
          const rows = prices.prices;
          const dealer = announcements.find((a: any) => a.banner || a.category === "dealer" || a.category === "weather");
          const picked = rows.find((p) => p.count === count) ?? rows.find((p) => p.count === 50) ?? rows[0];
          const index = picked ? rows.indexOf(picked) : 0;
          const latest = requests.data?.items[0];
          const step = latest ? STEPS.indexOf(latest.status) : -1;
          return (
            <>
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <H2 s={17}>{app.t("Today’s prices")}</H2>
                    {prices.list ? <Muted s={11}>Updated {dateTime(prices.list.published_at)} · ₹ per KG</Muted> : null}
                  </View>
                  <Button label={app.t("History")} kind="link" onPress={() => app.go("prices")} />
                </View>
                {prices.list?.expired ? <Note>These prices have passed their validity date. Please confirm with Aqua Origin before selling.</Note> : null}
                {rows.length === 0 ? <Card><Muted>Aqua Origin has not published prices yet.</Muted></Card> : (
                  <>
                    <Grid cols={4}>
                      {rows.map((p) => {
                        const d = change(p);
                        const k = look(d);
                        return (
                          <Pressable key={p.count} accessibilityRole="button" accessibilityLabel={`${p.count} count, ${money(p.price)}`} onPress={() => app.go("sell", { count: p.count })}
                            style={{ borderRadius: 14, borderWidth: 1.5, borderColor: k.line, backgroundColor: k.bg, paddingVertical: 8, paddingHorizontal: 2, alignItems: "center", gap: 2 }}>
                            <T s={10} w={800} c={C.primary} numberOfLines={1}>{p.count} Count</T>
                            <T s={17} w={800} c={k.ink} numberOfLines={1} adjustsFontSizeToFit>{money(p.price)}</T>
                            <T s={10} w={800} c={k.ink} numberOfLines={1}>{d ? (d > 0 ? "▲ " : "▼ ") + money(Math.abs(d)) : "No change"}</T>
                          </Pressable>
                        );
                      })}
                    </Grid>
                    <Muted s={11}>Tap a price to sell that count.</Muted>
                  </>
                )}
              </View>

              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable accessibilityRole="button" accessibilityLabel="Weather today" style={todayCard} onPress={() => (w ? setSheet("weather") : app.go("weather"))}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Art xml={ART.weatherSmall} width={32} height={32} /><T s={11} w={800} c={C.primary} lh={1.3} style={{ flex: 1 }}>{weather.place} today</T></View>
                  <T s={18} w={800} lh={1.3}>{w ? `${Math.round(w.daily.temperature_2m_max[0])}° / ${Math.round(w.daily.temperature_2m_min[0])}°` : "–"}</T>
                  <T s={11} c={C.muted}>{w ? sky(w.current.weather_code) : weather.error ? "Forecast unavailable" : "Loading forecast"}</T>
                  <T s={11} w={800} c={C.primary}>View details</T>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Tithi today" style={todayCard} onPress={() => setSheet("moon")}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Art xml={ART.moonSmall} width={32} height={32} /><T s={11} w={800} c={C.primary}>Tithi today</T></View>
                  <T s={14} w={800} lh={1.3}>{moon.tithi}</T>
                  <T s={11} c={C.muted}>Amavasya on {shortDay(amavasya)}</T>
                  <T s={11} w={800} c={C.primary}>View details</T>
                </Pressable>
              </View>

              {dealer && dealer.id !== hidden ? (
                <View style={{ borderRadius: 18, backgroundColor: C.amberBg, borderWidth: 1, borderColor: C.amberLine, paddingVertical: 10, paddingLeft: 14, paddingRight: 6, flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Pressable style={{ flex: 1 }} accessibilityRole="button" onPress={() => app.go("notifications")}>
                    <T s={11} w={800} c={C.amber}>{dealer.category === "dealer" ? "MESSAGE FROM YOUR DEALER" : "WEATHER WARNING"}</T>
                    <T s={13} w={700} c={C.amber}>{dealer.body}</T>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message" onPress={() => setHidden(dealer.id)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                    <Icon d={PATH.close} size={18} color={C.amber} weight={2.6} />
                  </Pressable>
                </View>
              ) : null}

              <View style={{ marginTop: 2, marginBottom: -4 }}><H2 s={17}>{app.t("Farm tools")}</H2></View>
              <Grid cols={3} gap={8}>
                {TOOLS.map(([route, label, sub, art]) => (
                  <Pressable key={route} accessibilityRole="button" accessibilityLabel={app.t(label)} onPress={() => app.go(route)}
                    style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#dcecea", borderRadius: 20, boxShadow: SHADOW, paddingTop: 12, paddingBottom: 10, paddingHorizontal: 4, alignItems: "center", gap: 7 }}>
                    <Art xml={ART[art]} width={52} height={52} />
                    <View style={{ alignItems: "center" }}><T s={12} w={800} center numberOfLines={1}>{app.t(label)}</T><T s={10} w={600} c={C.muted} center numberOfLines={1}>{sub}</T></View>
                  </Pressable>
                ))}
              </Grid>

              {picked ? (
                <LinearGradient colors={TEAL} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, overflow: "hidden", paddingTop: 20, paddingHorizontal: 18, paddingBottom: 18, gap: 4, boxShadow: "0px 20px 34px -20px rgba(7,94,105,0.85)" }}>
                  <View style={{ position: "absolute", right: -8, top: 34, opacity: 0.95 }}><Art xml={ART.prawn} width={132} height={112} /></View>
                  <T s={24} w={800} c="#fff" lh={1.25} style={{ maxWidth: 205, minHeight: 90, marginBottom: 22 }}>{app.t("What is your harvest worth today?")}</T>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}><T w={700} c="#fff">{app.t("Prawn count")}</T><T s={18} w={800} c="#fff">{picked.count} Count</T></View>
                  <Slider accessibilityLabel="Prawn count" style={{ width: "100%", height: 44 }} minimumValue={0} maximumValue={Math.max(1, rows.length - 1)} step={1} value={index}
                    onValueChange={(v) => setCount(rows[Math.round(v)]?.count ?? picked.count)} minimumTrackTintColor="#ffb08e" maximumTrackTintColor="#3f3f46" thumbTintColor="#ffb08e" />
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}><T w={700} c="#fff">{app.t("Quantity")}</T><T s={18} w={800} c="#fff">{num(qty)} KG</T></View>
                  <Slider accessibilityLabel="Quantity" style={{ width: "100%", height: 44 }} minimumValue={100} maximumValue={50000} step={100} value={2000}
                    onValueChange={(v) => setQty(Math.round(v))} minimumTrackTintColor="#ffb08e" maximumTrackTintColor="#3f3f46" thumbTintColor="#ffb08e" />
                  <View style={{ borderRadius: 20, backgroundColor: "#fff", paddingVertical: 14, paddingHorizontal: 16, alignItems: "center", gap: 2, marginTop: 4 }}>
                    <T s={12} w={700} c={C.muted}>{app.t("Estimated value")}</T>
                    <T s={36} w={800} c={C.navy} numberOfLines={1} adjustsFontSizeToFit>{money(Math.round(qty * picked.price))}</T>
                    <T s={11} c={C.muted} center>at {money(picked.price)} per KG. We confirm the final price.</T>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={app.t("Sell this harvest")} onPress={() => app.go("sell", { count: picked.count, qty: String(qty) })} style={{ marginTop: 10 }}>
                    <LinearGradient colors={ORANGE} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ minHeight: 58, borderRadius: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
                      <Icon d={PATH.send} size={22} color="#fff" weight={2.4} /><T s={18} w={800} c="#fff">{app.t("Sell this harvest")}</T>
                    </LinearGradient>
                  </Pressable>
                </LinearGradient>
              ) : null}

              {latest ? (
                <Card label="Your selling request" onPress={() => app.go("requests", { open: latest.id })} style={{ padding: 16, paddingVertical: 16, gap: 12 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}><T s={14} w={800}>{app.t("Your selling request")}</T><Pill text={STATUS[latest.status]} /></View>
                  <T s={18} w={800}>{latest.prawn_count} Count · {num(latest.quantity_kg)} KG</T>
                  <View style={{ flexDirection: "row" }}>
                    {SHORT.map((label, i) => (
                      <View key={label} style={{ flex: 1, alignItems: "center", gap: 5 }}>
                        <View style={{ alignSelf: "stretch", height: 6, backgroundColor: i <= step ? "#0c7c8c" : "#d8e8e8" }} />
                        <T s={10} w={700} c={C.body}>{label}</T>
                      </View>
                    ))}
                  </View>
                </Card>
              ) : null}

              <View style={{ borderRadius: 22, backgroundColor: C.navy, padding: 18, gap: 12 }}>
                <T s={16} w={800} c="#fff">{app.t("Selling is simple")}</T>
                {HOW.map((text, i) => (
                  <View key={text} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#ffb08e", alignItems: "center", justifyContent: "center" }}><T w={800} c={C.navy}>{i + 1}</T></View>
                    <T c="#fff" lh={1.45} style={{ flex: 1 }}>{text}</T>
                  </View>
                ))}
              </View>
            </>
          );
        }}
      </Gate>

      {sheet === "weather" && w ? (
        <Sheet title={`${weather.place} weather`} sub={day(today)} icon={<Art xml={ART.weatherSheet} width={46} height={46} />} onClose={() => setSheet("")}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
            <T s={40} w={800}>{Math.round(w.current.temperature_2m)}°</T>
            <T c={C.muted} style={{ flex: 1 }}>{sky(w.current.weather_code)} · feels like {Math.round(w.current.apparent_temperature)}°</T>
          </View>
          <Grid cols={3} gap={8}>
            {[
              <Fact key="r" k="Rain chance" v={`${w.daily.precipitation_probability_max[0] ?? 0}%`} />,
              <Fact key="w" k="Wind" v={`${Math.round(w.current.wind_speed_10m)} km/h`} />,
              <Fact key="h" k="Humidity" v={`${w.current.relative_humidity_2m}%`} />,
              <Fact key="s" k="Sunrise" v={clock(w.daily.sunrise[0])} />,
              <Fact key="t" k="Sunset" v={clock(w.daily.sunset[0])} />,
              <Fact key="u" k="UV index" v={String(Math.round(w.daily.uv_index_max[0]))} />,
            ]}
          </Grid>
          <H2 s={14}>Through the day</H2>
          <Grid cols={6} gap={4}>
            {[6, 9, 12, 15, 18, 21].map((h) => (
              <View key={h} style={{ borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingVertical: 7, alignItems: "center", gap: 3 }}>
                <T s={10} c={C.muted}>{h % 12 || 12}{h < 12 ? "am" : "pm"}</T>
                <T s={14} w={800}>{Math.round(w.hourly.temperature_2m[h])}°</T>
                <T s={9} w={700} c={C.primary}>{w.hourly.precipitation_probability[h] ?? 0}%</T>
              </View>
            ))}
          </Grid>
          {todayNote ? <PondTip text={todayNote} /> : null}
          <Muted s={11}>Weather data by Open-Meteo.com</Muted>
          <Button label="See the 5-day forecast" onPress={() => { setSheet(""); app.go("weather"); }} />
        </Sheet>
      ) : null}
      {sheet === "moon" ? (
        <Sheet title={moon.tithi} sub={`${day(today)} · estimated`} icon={<MoonDisc date={today} size={46} />} onClose={() => setSheet("")}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 18, backgroundColor: C.navy, padding: 14 }}>
            <MoonDisc date={today} size={60} back="#334155" />
            <View style={{ flex: 1 }}>
              <T s={17} w={800} c="#fff">{moon.lit < 1 ? "New moon" : moon.lit > 99 ? "Full moon" : `${moon.n <= 15 ? "Waxing" : "Waning"} ${moon.lit < 45 ? "crescent" : moon.lit < 55 ? "half" : "gibbous"}`}</T>
              <T s={12} c="#fff">{moon.lit}% of the moon is lit</T>
            </View>
          </View>
          <Grid cols={3} gap={8}>
            {[
              <Fact key="p" k="Paksha" v={moon.n <= 15 ? "Shukla" : "Krishna"} />,
              <Fact key="n" k="Tithi number" v={`${moon.n} of 30`} />,
              <Fact key="t" k="Tomorrow" v={moonOn(new Date(today.getTime() + 86400000)).tithi.replace(/^(Shukla|Krishna) /, "")} />,
            ]}
          </Grid>
          <View><Row label="Next Amavasya" value={shortDay(amavasya)} /><Row label="Next Pournami" value={shortDay(pournami)} /></View>
          {farm.data ? <PondTip text={moon.n > 15 ? farm.data.content.moon.amavasya : farm.data.content.moon.pournami} /> : null}
          <Muted s={11}>Estimated from the moon&apos;s age. Check your panchangam before fixing dates.</Muted>
          <Button label="Open the moon calendar" onPress={() => { setSheet(""); app.go("moon"); }} />
        </Sheet>
      ) : null}
    </Screen>
  );
}
