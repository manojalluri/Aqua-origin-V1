import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, useApi, useSubmit } from "../api";
import { dateTime } from "../format";
import { LocationFields } from "../locationPicker";
import { hasErrors, validateConfirmPassword, validateEmail, validatePassword, validateProfileFields } from "../validation";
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
              {([["Farmer name", p.name], ["Mobile number", p.mobile], ["Email address", p.email || "Not set"], ["Full address", p.address], ["Village", p.village], ["Mandal", p.mandal], ["District", p.district], ["State", p.state]] as const).map(([k, v]) => <Row key={k} label={k} value={v} pad={12} size={14} />)}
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
  const [pw, setPw] = useState({ current: "", password: "", confirmPassword: "" });
  const [saved, setSaved] = useState("");
  const f = useSubmit();
  const p = useSubmit();
  useEffect(() => { if (profile.data && !d) setD(profile.data); }, [profile.data, d]);
  const updateProfile = (patch: Record<string, string>) => {
    setD({ ...d, ...patch });
    setSaved("");
    for (const k of Object.keys(patch)) f.clearField(k);
  };

  return (
    <Screen>
      <BackTitle title="Edit profile" />
      <Gate data={d ?? undefined} error={profile.error} retry={profile.reload}>
        {() => (
          <>
            <Card>
              <Field label="Full name" value={d.name} onChangeText={(v) => updateProfile({ name: v })} error={f.fields.name} />
              <Field label="Email address" keyboardType="email-address" autoCapitalize="none" value={d.email ?? ""} onChangeText={(v) => updateProfile({ email: v })} error={f.fields.email} />
              <LocationFields
                value={{ state: d.state ?? "", district: d.district ?? "", mandal: d.mandal ?? "", village: d.village ?? "" }}
                errors={f.fields}
                onChange={updateProfile}
              />
              <Field label="Full address" value={d.address} onChangeText={(v) => updateProfile({ address: v })} error={f.fields.address} multiline />
              {f.error ? <Note kind="error">{f.error}</Note> : null}
              <Button label="Save profile" busy={f.busy} onPress={() => {
                const errs = validateProfileFields({
                  name: d.name ?? "",
                  state: d.state ?? "",
                  district: d.district ?? "",
                  mandal: d.mandal ?? "",
                  village: d.village ?? "",
                  address: d.address ?? "",
                });
                const emailErr = validateEmail(d.email ?? "");
                if (emailErr) errs.email = emailErr;
                if (hasErrors(errs)) {
                  f.fail("Please check the highlighted fields.", errs);
                  return;
                }
                f.run(async () => {
                  await api("farmer/profile", "PUT", { name: d.name, email: (d.email ?? "").trim().toLowerCase(), village: d.village, mandal: d.mandal, district: d.district, state: d.state, address: d.address });
                  setSaved("Profile saved.");
                });
              }} />
            </Card>
            <Card>
              <H2>Change password</H2>
              <Field label="Current password" secureTextEntry value={pw.current} onChangeText={(v) => { setPw({ ...pw, current: v }); p.clearField("current"); }} error={p.fields.current} />
              <Field label="New password" secureTextEntry value={pw.password} onChangeText={(v) => { setPw({ ...pw, password: v }); p.clearField("password"); }} error={p.fields.password} />
              <T s={12} c={C.muted}>At least 8 characters, with a letter and a number.</T>
              <Field label="Confirm new password" secureTextEntry value={pw.confirmPassword} onChangeText={(v) => { setPw({ ...pw, confirmPassword: v }); p.clearField("confirmPassword"); }} error={p.fields.confirmPassword} />
              {p.error ? <Note kind="error">{p.error}</Note> : null}
              <Button label="Change password" kind="outline" busy={p.busy} onPress={() => {
                const errs: Record<string, string> = {};
                if (!pw.current) errs.current = "Enter your current password";
                const pwErr = validatePassword(pw.password);
                if (pwErr) errs.password = pwErr;
                else if (pw.current === pw.password) errs.password = "Choose a different password from your current one";
                const confirmErr = validateConfirmPassword(pw.password, pw.confirmPassword);
                if (confirmErr) errs.confirmPassword = confirmErr;
                if (hasErrors(errs)) {
                  p.fail("Please check the highlighted fields.", errs);
                  return;
                }
                p.run(async () => {
                  await api("farmer/password", "POST", pw);
                  setPw({ current: "", password: "", confirmPassword: "" });
                  setSaved("Password changed.");
                });
              }} />
            </Card>
            {saved ? <Note kind="ok">{saved}</Note> : null}
          </>
        )}
      </Gate>
    </Screen>
  );
}
