import { useState } from "react";
import { Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Platform } from "react-native";
import { api, useApi, useSubmit } from "../api";
import { dateTime, day, iso, num } from "../format";
import { useApp } from "../nav";
import { Button, C, Card, Field, Gate, H1, H2, Icon, inputStyle, Muted, Note, PATH, Pill, Row, Screen, T } from "../ui";
import { STATUS, STEPS } from "./home";

const MAX_KG = 50000;
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d; };
const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/** The count drop-down. */
function Select({ label, value, options, onChange }: { label: string; value: number; options: number[]; onChange: (v: number) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <T w={700}>{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => setOpen(true)} style={{ height: 48, borderRadius: 12, borderWidth: 1, borderColor: C.field, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <T s={15}>{value ? `${value} Count` : "Select count"}</T>
        <Icon d={PATH.down} size={18} color={C.ink} />
      </Pressable>
      {open ? (
        <Modal transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable accessibilityLabel="Close list" onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "rgba(6,47,58,0.55)", justifyContent: "center", padding: 32 }}>
            <ScrollView style={{ flexGrow: 0, backgroundColor: "#fff", borderRadius: 20 }} contentContainerStyle={{ padding: 8 }}>
              {options.map((o) => (
                <Pressable key={o} accessibilityRole="button" accessibilityLabel={`${o} Count`} onPress={() => { onChange(o); setOpen(false); }} style={{ minHeight: 48, borderRadius: 12, paddingHorizontal: 14, justifyContent: "center", backgroundColor: o === value ? C.tint : "#fff" }}>
                  <T s={15} w={o === value ? 800 : 500}>{o} Count</T>
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}

export function Sell({ count: initialCount, qty: initialQty }: { count?: number; qty?: string }) {
  const app = useApp();
  const counts = useApi<{ counts: { count: number }[] }>("farmer/counts");
  const profile = useApi<any>("farmer/profile");
  const [count, setCount] = useState(initialCount ?? 0);
  const [qty, setQty] = useState(initialQty && initialQty !== "0" ? initialQty : "");
  const [mode, setMode] = useState<"" | "tomorrow" | "custom">("");
  const [custom, setCustom] = useState<Date | null>(null);
  const [typed, setTyped] = useState("");
  const [picker, setPicker] = useState(false);
  const [message, setMessage] = useState("");
  const [key, setKey] = useState(newKey); // the same key on retry, so a request is never sent twice
  const f = useSubmit();

  const submit = () =>
    f.run(async () => {
      const quantity = Number(qty);
      if (!count) throw new Error("Choose a prawn count.");
      if (!(quantity > 0) || quantity > MAX_KG) throw new Error(`Enter a quantity between 1 and ${num(MAX_KG)} KG.`);
      if (!mode) throw new Error("Choose the expected harvest date.");
      const date = mode === "tomorrow" ? iso(tomorrow()) : Platform.OS === "web" ? typed : custom ? iso(custom) : "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < iso(tomorrow())) throw new Error("Choose a harvest date from tomorrow onwards.");
      // Name, phone and address are filled in by the server from your account.
      const out = await api<{ request_number: string }>("farmer/requests", "POST", { prawnCount: count, quantityKg: Math.round(quantity * 100) / 100, harvestDate: date, message, clientKey: key });
      setKey(newKey());
      app.go("requests", { sent: out.request_number });
    });

  const days = [
    ["tomorrow", "Tomorrow", day(tomorrow()).replace(/ \d{4}$/, "")],
    ["custom", "Custom date", custom ? day(custom).replace(/ \d{4}$/, "") : "Pick a day"],
  ] as const;

  return (
    <Screen>
      <View>
        <H1>{app.t("Sell Your Prawns")}</H1>
        <Muted>Check your details, then tell us what you have.</Muted>
      </View>
      <Gate data={profile.data} error={profile.error} retry={profile.reload}>
        {() => {
          const p = profile.data;
          return (
            <Card style={{ paddingTop: 6, paddingBottom: 8, gap: 0 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <H2>Your details</H2>
                <Button label="Edit profile" kind="link" onPress={() => app.go("editProfile")} />
              </View>
              {([["Farmer name", p.name], ["Mobile number", p.mobile], ["Full address", p.address], ["Village", p.village], ["Mandal", p.mandal], ["District", p.district], ["State", p.state]] as const).map(([k, v]) => <Row key={k} label={k} value={v} pad={8} />)}
            </Card>
          );
        }}
      </Gate>
      <Card style={{ paddingVertical: 16, gap: 9 }}>
        <H2>Prawn details</H2>
        <Select label={app.t("Prawn count")} value={count} options={(counts.data?.counts ?? []).map((c) => c.count)} onChange={setCount} />
        <T w={700}>Approximate available quantity (KG)</T>
        <TextInput accessibilityLabel="Quantity (KG)" keyboardType="decimal-pad" value={qty} onChangeText={setQty} style={[inputStyle, { height: 48 }]} />
        <T w={700}>Expected harvest date</T>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {days.map(([k, label, sub]) => {
            const on = mode === k;
            return (
              <Pressable key={k} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => { setMode(k); if (k === "custom" && Platform.OS !== "web") setPicker(true); }}
                style={{ flex: 1, minHeight: 58, borderRadius: 14, borderWidth: 2, borderColor: on ? C.primary : C.field, backgroundColor: on ? C.tint : "#fff", alignItems: "center", justifyContent: "center", gap: 2 }}>
                <T w={800}>{label}</T>
                <T s={11} w={600}>{sub}</T>
              </Pressable>
            );
          })}
        </View>
        {mode === "custom" && Platform.OS === "web" ? <Field label="Custom harvest date" bare placeholder="YYYY-MM-DD" value={typed} onChangeText={setTyped} /> : null}
        {picker && Platform.OS !== "web" ? (
          <DateTimePicker value={custom ?? tomorrow()} mode="date" minimumDate={tomorrow()}
            onChange={(event, d) => { if (Platform.OS !== "ios") setPicker(false); if (event.type !== "dismissed" && d) setCustom(d); }} />
        ) : null}
        <T w={700}>Additional message (optional)</T>
        <TextInput accessibilityLabel="Additional message (optional)" value={message} onChangeText={setMessage} maxLength={500} style={[inputStyle, { height: 48 }]} />
        {f.error ? <Note kind="error">{f.fields.harvestDate ?? f.fields.prawnCount ?? f.fields.quantityKg ?? f.error}</Note> : null}
        <Button label={app.t("Submit Selling Request")} height={52} size={16} busy={f.busy} onPress={submit} />
      </Card>
    </Screen>
  );
}

/** Progress, messages from the team and cancelling, shown under "View details". */
function Details({ id, onChanged }: { id: number; onChanged: () => void }) {
  const r = useApi<any>(`farmer/requests/${id}`, 15000);
  const [confirm, setConfirm] = useState(false);
  const f = useSubmit();
  if (!r.data) return <Muted>{r.error || "Loading…"}</Muted>;
  const status = r.data.status;
  const reached = STEPS.indexOf(status);
  const closed = status === "rejected" || status === "cancelled";
  const steps = closed ? ["submitted", status] : STEPS;
  return (
    <View style={{ gap: 8 }}>
      {steps.map((s, i) => {
        const event = [...r.data.events].reverse().find((e: any) => e.status === s);
        const done = closed || i <= reached;
        return (
          <View key={s} style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 3, backgroundColor: done ? "#0c7c8c" : "#d8e8e8" }} />
            <View style={{ flex: 1 }}>
              <T w={600}>{STATUS[s]}</T>
              {event ? <Muted s={11}>{dateTime(event.created_at)}</Muted> : null}
              {event?.farmer_message ? <Muted>{event.farmer_message}</Muted> : null}
            </View>
          </View>
        );
      })}
      {r.data.additional_message ? <Muted>Your message: {r.data.additional_message}</Muted> : null}
      {f.error ? <Note kind="error">{f.error}</Note> : null}
      {r.data.cancellable ? (
        confirm ? (
          <>
            <Note>Cancel this selling request?</Note>
            <Button label="Yes, cancel it" kind="teal" height={44} busy={f.busy} onPress={() => f.run(async () => { await api(`farmer/requests/${id}/cancel`, "POST"); setConfirm(false); await r.reload(); onChanged(); })} />
            <Button label="Keep request" kind="plain" height={44} onPress={() => setConfirm(false)} />
          </>
        ) : <Button label="Cancel request" kind="plain" height={44} onPress={() => setConfirm(true)} />
      ) : null}
    </View>
  );
}

export function Requests({ open: initial, sent }: { open?: number; sent?: string }) {
  const app = useApp();
  const list = useApi<{ items: any[] }>("farmer/requests", 20000);
  const [open, setOpen] = useState(initial ?? 0);
  return (
    <Screen onRefresh={list.reload}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}><H1 s={21}>{app.t("My Selling Requests")}</H1></View>
        <Button label={app.t("New request")} height={44} size={13} onPress={() => app.go("sell")} />
      </View>
      {sent ? <Note kind="ok">Request {sent} has been sent. Our team will contact you.</Note> : null}
      <Gate data={list.data} error={list.error} retry={list.reload}>
        {() => list.data!.items.length === 0 ? <Card><Muted>You have not sent a selling request yet.</Muted></Card> : (
          <>
            {list.data!.items.map((r) => (
              <Card key={r.id} style={{ paddingVertical: 16, gap: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <T w={700}>{r.request_number}</T>
                  <Pill text={STATUS[r.status]} />
                </View>
                <T s={18} w={800}>{r.prawn_count} Count · {num(r.quantity_kg)} KG</T>
                <Muted>Submitted {day(r.created_at)} · Harvest {day(r.expected_harvest_date)}</Muted>
                <View style={{ alignItems: "flex-start" }}>
                  <Button label={open === r.id ? "Hide details" : "View details"} kind="link" onPress={() => setOpen(open === r.id ? 0 : r.id)} />
                </View>
                {open === r.id ? <Details id={r.id} onChanged={list.reload} /> : null}
              </Card>
            ))}
          </>
        )}
      </Gate>
    </Screen>
  );
}
