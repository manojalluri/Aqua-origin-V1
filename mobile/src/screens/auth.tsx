import { ReactNode, useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, TextInputProps, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, saveToken, useSubmit } from "../api";
import { ART } from "../art";
import { Art, Button, C, Field, font, Icon, Note, ORANGE, PATH, T } from "../ui";

const EMPTY = { name: "", mobile: "", password: "", confirmPassword: "", village: "", mandal: "", district: "", state: "Andhra Pradesh", address: "", otp: "" };

function Boxed({ label, icon, error, right, ...p }: TextInputProps & { label: string; icon: string; error?: string; right?: ReactNode }) {
  return (
    <>
      <T w={700}>{label}</T>
      <View style={{ height: 54, flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 8, paddingRight: 6, borderWidth: 1, borderColor: error ? C.red : C.field, borderRadius: 16, backgroundColor: C.bg }}>
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", boxShadow: "0px 6px 12px -8px rgba(7,94,105,0.7)" }}><Icon d={icon} /></View>
        <TextInput accessibilityLabel={label} placeholderTextColor="#7b8f93" {...p} style={[font(400), { flex: 1, minWidth: 0, fontSize: 16, color: C.ink, height: "100%" }]} />
        {right}
      </View>
      {error ? <T s={12} w={700} c={C.red}>{error}</T> : null}
    </>
  );
}

const Tag = ({ icon, text }: { icon: string; text: string }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.32)", paddingVertical: 6, paddingHorizontal: 10 }}>
    <Icon d={icon} size={14} color="#fff" weight={2.4} /><T s={11} w={700} c="#fff">{text}</T>
  </View>
);

export function Auth({ onSignedIn }: { onSignedIn: () => void }) {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [d, setD] = useState(EMPTY);
  const [show, setShow] = useState(false);
  const [info, setInfo] = useState<{ otp: boolean; company: { name: string; phone: string } }>();
  const [sent, setSent] = useState("");
  const f = useSubmit();
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const set = (k: keyof typeof EMPTY) => (v: string) => setD((x) => ({ ...x, [k]: v }));
  const go = (m: typeof mode) => { setMode(m); setSent(""); };
  useEffect(() => { api("public/info").then(setInfo).catch(() => {}); }, []);

  const finish = async (path: string, body: object) => {
    const out = await api<{ token?: string }>(path, "POST", body);
    if (!out.token) throw new Error("Could not sign in. Please update the app.");
    // Pond records on this phone are kept separately for each farmer account.
    await AsyncStorage.setItem("ao_account", d.mobile.replace(/\D/g, "").slice(-10));
    await saveToken(out.token);
    onSignedIn();
  };
  const sendCode = () => f.run(async () => { await api("auth/otp", "POST", { mobile: d.mobile, purpose: mode === "reset" ? "reset" : "register" }); setSent("Code sent by SMS."); });

  const mobile = <Boxed label="Mobile number" icon={PATH.phone} placeholder="10-digit number" keyboardType="phone-pad" maxLength={10} value={d.mobile} onChangeText={set("mobile")} error={f.fields.mobile} />;
  const password = (
    <Boxed label={mode === "reset" ? "New password" : "Password"} icon={PATH.lock} placeholder="Your password" secureTextEntry={!show} autoCapitalize="none" value={d.password} onChangeText={set("password")} error={f.fields.password}
      right={<Pressable accessibilityRole="button" accessibilityLabel="Show or hide password" onPress={() => setShow(!show)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon d={PATH.eye} color={C.muted} weight={2} /></Pressable>} />
  );
  const otp = (
    <>
      <Button label="Send verification code" kind="plain" onPress={sendCode} />
      {sent ? <Note kind="ok">{sent}</Note> : null}
      <Field label="Verification code" keyboardType="number-pad" maxLength={6} value={d.otp} onChangeText={set("otp")} error={f.fields.otp} />
    </>
  );
  const cta = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={f.busy} onPress={onPress} style={{ opacity: f.busy ? 0.7 : 1 }}>
      <LinearGradient colors={ORANGE} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ minHeight: 58, borderRadius: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, boxShadow: "0px 16px 26px -16px rgba(207,61,28,0.95)" }}>
        <T s={18} w={800} c="#fff">{label}</T><Icon d={PATH.arrow} size={20} color="#fff" weight={2.6} />
      </LinearGradient>
    </Pressable>
  );
  const link = (label: string, onPress: () => void) => <Button label={label} kind="link" onPress={onPress} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: "#fff" }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <LinearGradient colors={["#12b5b0", "#0c7c8c", "#062f3a"]} locations={[0, 0.45, 1]} start={{ x: 0.3, y: 0 }} end={{ x: 0.7, y: 1 }} style={{ overflow: "hidden", paddingTop: top + 28, paddingHorizontal: 24, paddingBottom: 74 }}>
          <View style={{ position: "absolute", left: 0, top: 0 }}><Art xml={ART.bubbles} width={390} height={340} /></View>
          <View style={{ position: "absolute", right: 14, top: top + 16, opacity: 0.95 }}><Art xml={ART.prawn} width={132} height={112} /></View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }}><Art xml={ART.logo} width={38} height={38} /></View>
            <View>
              <T s={21} w={800} c="#fff"><T s={21} w={800} c={C.peach}>Aqua</T> Origin</T>
              <T s={10} w={700} c="#cdeeec" style={{ letterSpacing: 2 }}>PRICE · SELL · TRACK</T>
            </View>
          </View>
          <T s={36} w={800} c="#fff" lh={1.15} style={{ marginTop: 40, marginBottom: 10, letterSpacing: -0.9 }}>Fair Prices.{"\n"}<T s={36} w={800} c={C.peach}>Direct Selling.</T></T>
          <T s={14} c="#d9f3f1" lh={1.5} style={{ maxWidth: 300, marginBottom: 16 }}>Count-wise prices and simple selling requests for shrimp farmers.</T>
          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}><Tag icon={PATH.rupee} text="Daily prices" /><Tag icon={PATH.send} text="Quick selling" /><Tag icon={PATH.check} text="Live status" /></View>
          <View style={{ position: "absolute", left: 0, right: 0, bottom: -1 }}><SvgXml xml={ART.loginWave} width={width} height={56} /></View>
        </LinearGradient>

        <View style={{ flex: 1, backgroundColor: "#fff", marginTop: -3, paddingTop: 9, paddingHorizontal: 24, paddingBottom: 24, gap: 8 }}>
          <T s={24} w={800}>{mode === "login" ? "Welcome back" : mode === "register" ? "Create account" : "Reset password"}</T>
          <T c={C.muted} style={{ marginBottom: 4 }}>{mode === "login" ? "Farmer sign in" : mode === "register" ? "Tell us about you and your village" : "Get back into your account"}</T>
          {mode === "login" ? (
            <>
              {mobile}{password}
              <View style={{ alignSelf: "flex-end" }}>{link("Forgot password?", () => go("reset"))}</View>
              {f.error ? <Note kind="error">{f.error}</Note> : null}
              {cta("Login", () => f.run(() => finish("auth/login", { mobile: d.mobile, password: d.password })))}
              <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 2 }}><T c={C.muted}>New to Aqua Origin?</T>{link("Create account", () => go("register"))}</View>
            </>
          ) : mode === "register" ? (
            <>
              <Field label="Full name" value={d.name} onChangeText={set("name")} error={f.fields.name} />
              {mobile}
              <Field label="Village" value={d.village} onChangeText={set("village")} error={f.fields.village} />
              <Field label="Mandal" value={d.mandal} onChangeText={set("mandal")} error={f.fields.mandal} />
              <Field label="District" value={d.district} onChangeText={set("district")} error={f.fields.district} />
              <Field label="State" value={d.state} onChangeText={set("state")} error={f.fields.state} />
              <Field label="Full address" value={d.address} onChangeText={set("address")} error={f.fields.address} multiline />
              {password}
              <Field label="Confirm password" secureTextEntry={!show} autoCapitalize="none" value={d.confirmPassword} onChangeText={set("confirmPassword")} error={f.fields.confirmPassword} />
              {info?.otp ? otp : null}
              {f.error ? <Note kind="error">{f.error}</Note> : null}
              {cta("Create my account", () => f.run(() => finish("auth/register", d)))}
              {link("Back to sign in", () => go("login"))}
            </>
          ) : (
            <>
              {info?.otp ? (
                <>
                  {mobile}{otp}{password}
                  {f.error ? <Note kind="error">{f.error}</Note> : null}
                  {cta("Change password", () => f.run(async () => { await api("auth/reset-password", "POST", { mobile: d.mobile, otp: d.otp, password: d.password }); go("login"); }))}
                </>
              ) : <Note>Online password reset is not available yet. Please contact {info?.company.name ?? "Aqua Origin"}{info?.company.phone ? ` on ${info.company.phone}` : ""}.</Note>}
              {link("Back to sign in", () => go("login"))}
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
