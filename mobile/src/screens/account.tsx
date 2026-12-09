import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, useApi, useSubmit } from "../api";
import { dateTime } from "../format";
import { useApp } from "../nav";
import { BackTitle, Button, C, Card, Chips, Field, Gate, H1, H2, Muted, Note, Pill, Row, Screen, T } from "../ui";

export const LANGS = [["en", "English"], ["te", "తెలుగు"], ["hi", "हिन्दी"], ["ta", "தமிழ்"], ["ml", "മലയാളം"], ["or", "ଓଡ଼ିଆ"], ["bn", "বাংলা"], ["kn", "ಕನ್ನಡ"]] as const;

const PREFS = [["price", "Price changes", ["price_update"]], ["dealer", "Dealer messages", ["dealer"]], ["weather", "Weather warnings", ["weather"]]] as const;

export function Notifications() {
  const app = useApp();
  const list = useApi<{ items: any[] }>("farmer/notifications", 20000);
  const [open, setOpen] = useState(0);
  const [prefs, setPrefs] = useState<Record<string, boolean>>({ price: true, dealer: true, weather: true });
  useEffect(() => { AsyncStorage.getItem("ao_prefs").then((v) => v && setPrefs(JSON.parse(v))).catch(() => {}); }, []);
  const toggle = (k: string) => { const next = { ...prefs, [k]: !prefs[k] }; setPrefs(next); AsyncStorage.setItem("ao_prefs", JSON.stringify(next)).catch(() => {}); };
  const show = (n: any) => {
    setOpen(open === n.id ? 0 : n.id);
    if (!n.read) api(`farmer/notifications/${n.id}/read`, "POST").then(list.reload).catch(() => {});
  };
  const hidden = PREFS.filter(([k]) => !prefs[k]).flatMap(([, , c]) => c as readonly string[]);
  const items = (list.data?.items ?? []).filter((n) => !hidden.includes(n.category));

  return (
    <Screen onRefresh={list.reload}>
      <H1>{app.t("Notifications")}</H1>
      <Gate data={list.data} error={list.error} retry={list.reload}>
        {() => items.length === 0 ? <Card><Muted>No notifications yet.</Muted></Card> : (
          <>
            {items.map((n) => (
              <Card key={n.id} label={n.title} onPress={() => show(n)} style={{ gap: 4 }}>
                <T s={15} w={800}>{n.title}</T>
                <T c={C.muted} numberOfLines={open === n.id ? undefined : 2}>{n.body}</T>
                {open === n.id ? <Muted s={11}>{dateTime(n.published_at)}</Muted> : null}
                {open === n.id && n.request_id ? <View style={{ alignItems: "flex-start" }}><Button label="Open request" kind="link" onPress={() => app.go("requests", { open: n.request_id })} /></View> : null}
              </Card>
            ))}
          </>
        )}
      </Gate>
      <Card>
        <H2>Notify me about</H2>
        <View>
          {PREFS.map(([k, label]) => (
            <Pressable key={k} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: !!prefs[k] }} onPress={() => toggle(k)}
              style={{ minHeight: 48, borderTopWidth: 1, borderTopColor: C.rowLine, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <T w={700}>{label}</T>
              <View style={{ minWidth: 46, alignItems: "center" }}><Pill s={11} text={prefs[k] ? "On" : "Off"} bg={prefs[k] ? C.greenBg : "#eef2f8"} ink={prefs[k] ? C.green : "#475569"} /></View>
            </Pressable>
          ))}
        </View>
        <Muted>Chooses what shows in this list. The app does not send phone push alerts yet.</Muted>
      </Card>
    </Screen>
  );
}

const Languages = () => {
  const app = useApp();
  return <Chips options={LANGS} value={app.lang as any} onChange={app.setLang} />;
};

export function LanguageScreen() {
  return (
    <Screen>
      <BackTitle title="Language" />
      <Card>
        <Languages />
        <Muted>Menus, headings and main buttons change language. Longer advice text stays in English for now.</Muted>
      </Card>
    </Screen>
  );
}

export function Profile() {
  const app = useApp();
  const profile = useApi<any>("farmer/profile");
  return (
    <Screen onRefresh={profile.reload}>
      <H1>{app.t("My Profile")}</H1>
      <Gate data={profile.data} error={profile.error} retry={profile.reload}>
        {() => {
          const p = profile.data;
          return (
            <Card label="Edit profile" onPress={() => app.go("editProfile")} style={{ paddingVertical: 6, gap: 0 }}>
              {([["Farmer name", p.name], ["Mobile number", p.mobile], ["Full address", p.address], ["Village", p.village], ["Mandal", p.mandal], ["District", p.district], ["State", p.state]] as const).map(([k, v]) => <Row key={k} label={k} value={v} pad={12} size={14} />)}
            </Card>
          );
        }}
      </Gate>
      <Card>
        <H2>{app.t("Language")}</H2>
        <Languages />
      </Card>
      <Button label={app.t("Logout")} kind="plain" onPress={app.signOut} />
    </Screen>
  );
}

export function EditProfile() {
  const profile = useApi<any>("farmer/profile");
  const [d, setD] = useState<any>(null);
  const [pw, setPw] = useState({ current: "", password: "" });
  const [saved, setSaved] = useState("");
  const f = useSubmit();
  const p = useSubmit();
  useEffect(() => { if (profile.data && !d) setD(profile.data); }, [profile.data, d]);
  const set = (k: string) => (v: string) => { setD({ ...d, [k]: v }); setSaved(""); };

  return (
    <Screen>
      <BackTitle title="Edit profile" />
      <Gate data={d ?? undefined} error={profile.error} retry={profile.reload}>
        {() => (
          <>
            <Card>
              {([["name", "Full name"], ["village", "Village"], ["mandal", "Mandal"], ["district", "District"], ["state", "State"], ["address", "Full address"]] as const).map(([k, label]) => (
                <Field key={k} label={label} value={d[k]} onChangeText={set(k)} error={f.fields[k]} multiline={k === "address"} />
              ))}
              {f.error ? <Note kind="error">{f.error}</Note> : null}
              <Button label="Save profile" busy={f.busy} onPress={() => f.run(async () => {
                await api("farmer/profile", "PUT", { name: d.name, village: d.village, mandal: d.mandal, district: d.district, state: d.state, address: d.address });
                setSaved("Profile saved.");
              })} />
            </Card>
            <Card>
              <H2>Change password</H2>
              <Field label="Current password" secureTextEntry value={pw.current} onChangeText={(v) => setPw({ ...pw, current: v })} error={p.fields.current} />
              <Field label="New password" secureTextEntry value={pw.password} onChangeText={(v) => setPw({ ...pw, password: v })} error={p.fields.password} />
              {p.error ? <Note kind="error">{p.error}</Note> : null}
              <Button label="Change password" kind="outline" busy={p.busy} onPress={() => p.run(async () => { await api("farmer/password", "POST", pw); setPw({ current: "", password: "" }); setSaved("Password changed."); })} />
            </Card>
            {saved ? <Note kind="ok">{saved}</Note> : null}
          </>
        )}
      </Gate>
    </Screen>
  );
}
