import { useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useApi } from "../api";
import { dateTime, day, money } from "../format";
import { useApp } from "../nav";
import { C, Card, Chips, Gate, H1, H2, Icon, Muted, Note, Pill, Row, Screen, T } from "../ui";
import { change, look, PriceData } from "./home";

type Farm = { markets: { species: string; market: string; count: number; price: number; updated_at: string }[] };
type History = { items: { count: number; price: number; changed_at: string }[] };
const short = (d: Date) => day(d).replace(/ \d{4}$/, "");

/** Line chart of the prices that were really published. Each price holds until the next change. */
function Chart({ points, days }: { points: History["items"]; days: number }) {
  const end = Date.now();
  const start = end - days * 86400000;
  const before = [...points].reverse().find((p) => new Date(p.changed_at).getTime() < start);
  const inside = points.filter((p) => new Date(p.changed_at).getTime() >= start);
  const list = [...(before ? [{ t: start, v: before.price }] : []), ...inside.map((p) => ({ t: new Date(p.changed_at).getTime(), v: p.price }))];
  if (!list.length) return <Muted>No price has been published for this count in the last {days} days.</Muted>;
  const values = list.map((p) => p.v);
  const high = Math.max(...values), low = Math.min(...values);
  const x = (t: number) => 5 + ((t - start) / (end - start)) * 310;
  const y = (v: number) => (high === low ? 65 : 95 - ((v - low) / (high - low)) * 70);
  let line = `M${x(list[0].t)} ${y(list[0].v)}`;
  for (let i = 1; i < list.length; i++) line += ` H${x(list[i].t)} V${y(list[i].v)}`;
  const last = list[list.length - 1];
  line += ` H315`;
  return (
    <>
      <Svg width="100%" height={125} viewBox="0 0 320 120" preserveAspectRatio="none" accessibilityLabel="Price trend">
        <Path d="M0 30H320M0 65H320M0 100H320" stroke={C.line} strokeWidth={1} />
        <Path d={`${line} V115 H${x(list[0].t)} Z`} fill={C.primary} opacity={0.12} />
        <Path d={line} fill="none" stroke={C.primary} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={315} cy={y(last.v)} r={5} fill="#ff6b45" stroke="#fff" strokeWidth={2} />
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Muted s={11}>{short(new Date(start))}</Muted><Muted s={11}>{short(new Date(end))}</Muted></View>
      <View><Row label="Highest" value={money(high)} /><Row label="Lowest" value={money(low)} /></View>
    </>
  );
}

export function Prices() {
  const app = useApp();
  const prices = useApi<PriceData>("farmer/prices", 30000);
  const history = useApi<History>("farmer/price-history");
  const farm = useApi<Farm>("farmer/farm");
  const [species, setSpecies] = useState<"vannamei" | "tiger">("vannamei");
  const [count, setCount] = useState(50);
  const [days, setDays] = useState(7);

  const markets = farm.data?.markets ?? [];
  const tiger = markets.filter((m) => m.species === "tiger");

  return (
    <Screen onRefresh={() => { prices.reload(); history.reload(); farm.reload(); }}>
      <H1>{app.t("Today's Prawn Prices")}</H1>
      <Gate data={prices.data} error={prices.error} retry={prices.reload}>
        {() => {
          const { list, prices: rows } = prices.data!;
          const selected = rows.find((p) => p.count === count) ?? rows[0];
          const here = markets.filter((m) => m.species === "vannamei" && m.count === selected?.count);
          return (
            <>
              {list ? (
                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  <Pill s={11} text={list.expired ? "Price list expired" : "Active price list"} bg={list.expired ? C.amberBg : C.greenBg} ink={list.expired ? C.amber : "#14532d"} />
                  <Muted>Updated {dateTime(list.published_at)}</Muted>
                </View>
              ) : null}
              <Chips options={[["vannamei", "Vannamei"], ["tiger", "Tiger prawn"]] as const} value={species} onChange={setSpecies} />
              {species === "tiger" ? (
                tiger.length === 0 ? <Card><Muted>Aqua Origin has not published tiger prawn rates yet.</Muted></Card> : (
                  <>
                    {tiger.map((g) => (
                      <Card key={`${g.market}-${g.count}`}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Pill s={13} text={`${g.count} Count · ${g.market}`} bg={C.tint} ink={C.primary} />
                          <T s={21} w={800}>{money(g.price)}<T s={11} c={C.muted}> /KG</T></T>
                        </View>
                      </Card>
                    ))}
                  </>
                )
              ) : !list || !selected ? <Card><Muted>Aqua Origin has not published prices yet.</Muted></Card> : (
                <>
                  <Card>
                    <H2>Price history · {selected.count} Count</H2>
                    <Chips cols={4} options={rows.map((p) => [p.count, String(p.count)] as const)} value={selected.count} onChange={setCount} />
                    <Chips options={[[7, "7 days"], [30, "30 days"]] as const} value={days} onChange={setDays} />
                    <Chart days={days} points={(history.data?.items ?? []).filter((h) => h.count === selected.count)} />
                  </Card>
                  <Card>
                    <H2>Andhra markets · {selected.count} Count</H2>
                    {here.length === 0 ? <Muted>No market rates have been published for this count.</Muted> : <View>{here.map((m) => <Row key={m.market} label={m.market} value={`${money(m.price)} /KG`} />)}</View>}
                    {here.length ? <Muted>Shown for comparison. Aqua Origin buys at its own price below.</Muted> : null}
                  </Card>
                  {rows.map((p) => {
                    const d = change(p);
                    const k = look(d);
                    return (
                      <Pressable key={p.count} accessibilityRole="button" accessibilityLabel={`Sell ${p.count} count`} onPress={() => app.go("sell", { count: p.count })}
                        style={{ borderRadius: 20, borderWidth: 2, borderColor: k.line, backgroundColor: k.bg, paddingVertical: 13, paddingHorizontal: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <View style={{ alignItems: "flex-start", gap: 6 }}>
                          <Pill s={13} text={`${p.count} Count`} bg={C.tint} ink={C.primary} />
                          {d ? <T s={12} w={700} c={C.body}>Was {money(p.previous_price!)}</T> : null}
                          <Muted s={11}>Updated {day(list.published_at)}</Muted>
                        </View>
                        <View style={{ alignItems: "flex-end", gap: 5 }}>
                          <T s={23} w={800} c={k.ink}>{money(p.price)}<T s={11} c={C.muted}> /KG</T></T>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 20, paddingVertical: 4, paddingHorizontal: 10, backgroundColor: k.chip }}>
                            <Icon d={k.arrow} size={13} color={k.chipInk} weight={3.5} />
                            <T s={12} w={800} c={k.chipInk}>{d ? `${d > 0 ? "Up" : "Down"} ${money(Math.abs(d))}` : "No change"}</T>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </>
              )}
              {species === "tiger" && tiger.length ? <Note>Market rates, shown for information only.</Note> : null}
            </>
          );
        }}
      </Gate>
    </Screen>
  );
}
