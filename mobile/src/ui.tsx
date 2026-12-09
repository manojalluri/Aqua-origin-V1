// Shared building blocks. Sizes and colours are taken from the design canvas.
import { ReactNode } from "react";
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleProp, Text, TextInput, TextInputProps, TextProps, TextStyle, View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path, SvgXml } from "react-native-svg";
import { useApp } from "./nav";

export const C = {
  ink: "#0d2228", muted: "#4b666b", body: "#3b585e", primary: "#0b7285", navy: "#062f3a", coral: "#e2512b", coralDark: "#b83a18",
  line: "#dcecea", field: "#cbe1df", rowLine: "#eaf4f3", tint: "#e6f7f6", bg: "#f4faf9", peach: "#ffc2a6",
  green: "#166534", greenBg: "#dcfce7", red: "#b91c1c", redBg: "#fef2f2", amber: "#7c2d12", amberBg: "#fff7ed", amberLine: "#fed7aa",
};
export const ORANGE = ["#cf3d1c", "#e2512b", "#ff6b45"] as const;
export const TEAL = ["#12b5b0", "#0c7c8c", "#074e63"] as const;
export const SHADOW = "0px 12px 28px -22px rgba(7,94,105,0.5)";

const FONT = { 400: "PlusJakartaSans_400Regular", 500: "PlusJakartaSans_500Medium", 600: "PlusJakartaSans_600SemiBold", 700: "PlusJakartaSans_700Bold", 800: "PlusJakartaSans_800ExtraBold" } as const;
export type Weight = keyof typeof FONT;
export const font = (w: Weight = 400) => ({ fontFamily: FONT[w] });

/** Text in the design's font. s = size, w = weight, c = colour, lh = line height multiplier. */
export function T({ s = 13, w = 400, c = C.ink, lh, center, style, ...p }: TextProps & { s?: number; w?: Weight; c?: string; lh?: number; center?: boolean }) {
  // The brand font has no Indian scripts, so those use the phone's own font at the same weight.
  const indic = [p.children].flat().some((x) => typeof x === "string" && /[\u0900-\u0D7F]/.test(x));
  const face: TextStyle = indic ? { fontWeight: String(w) as TextStyle["fontWeight"] } : font(w);
  return <Text {...p} style={[face, { fontSize: s, color: c }, lh ? { lineHeight: s * lh } : null, center && { textAlign: "center" }, style]} />;
}

export const Art = ({ xml, width, height }: { xml: string; width: number; height: number }) => <SvgXml xml={xml} width={width} height={height} />;
export const Icon = ({ d, size = 19, color = C.primary, weight = 2.2 }: { d: string; size?: number; color?: string; weight?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round"><Path d={d} /></Svg>
);
export const PATH = {
  bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4", send: "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z", rupee: "M7 5h11M7 10h11M8 5c7 0 7 10 0 10H7l8 6",
  phone: "M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2", lock: "M6 11h12v10H6zM9 11V7a3 3 0 0 1 6 0v4",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", arrow: "M5 12h14M13 6l6 6-6 6", check: "M5 13l4 4L19 7",
  back: "M19 12H5M11 6l-6 6 6 6", close: "M6 6l12 12M18 6L6 18", camera: "M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z", down: "M6 9l6 6 6-6",
};

export function Screen({ children, onRefresh, scrollRef }: { children: ReactNode; onRefresh?: () => void; scrollRef?: any }) {
  return (
    <ScrollView ref={scrollRef} style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 22, gap: 12 }}
      refreshControl={onRefresh ? <RefreshControl refreshing={false} onRefresh={onRefresh} /> : undefined}>
      {children}
    </ScrollView>
  );
}

export const H1 = ({ children, s = 23 }: { children: ReactNode; s?: number }) => <T s={s} w={800} accessibilityRole="header">{children}</T>;
export const H2 = ({ children, s = 15 }: { children: ReactNode; s?: number }) => <T s={s} w={800}>{children}</T>;
export const Muted = ({ children, s = 12, center }: { children: ReactNode; s?: number; center?: boolean }) => <T s={s} c={C.muted} lh={1.45} center={center}>{children}</T>;

export function BackTitle({ title, sub, onBack }: { title: string; sub?: string; onBack?: () => void }) {
  const app = useApp();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack ?? app.back} style={{ width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: "#e2e8f0", backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }}>
        <Icon d={PATH.back} size={20} color={C.navy} weight={2.4} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <T s={22} w={800} accessibilityRole="header">{app.t(title)}</T>
        {sub ? <Muted>{sub}</Muted> : null}
      </View>
    </View>
  );
}

export function Card({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const base: ViewStyle = { backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 20, boxShadow: SHADOW, paddingVertical: 14, paddingHorizontal: 16, gap: 10 };
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[base, style]}>{children}</Pressable>
    : <View style={[base, style]}>{children}</View>;
}

/** Equal-width columns, like the grids in the design. */
export function Grid({ cols, gap = 6, children }: { cols: number; gap?: number; children: ReactNode[] }) {
  const items = children.flat().filter(Boolean);
  const rows = Array.from({ length: Math.ceil(items.length / cols) }, (_, i) => items.slice(i * cols, i * cols + cols));
  return (
    <View style={{ gap }}>
      {rows.map((row, i) => (
        <View key={i} style={{ flexDirection: "row", gap }}>
          {Array.from({ length: cols }, (_, j) => <View key={j} style={{ flex: 1, minWidth: 0 }}>{row[j] ?? null}</View>)}
        </View>
      ))}
    </View>
  );
}

export function Chips<V extends string | number>({ options, value, onChange, cols = 2 }: { options: readonly (readonly [V, string])[]; value: V; onChange: (v: V) => void; cols?: number }) {
  return (
    <Grid cols={cols}>
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <Pressable key={v} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => onChange(v)}
            style={{ flex: 1, minHeight: 44, paddingVertical: 4, paddingHorizontal: 6, borderRadius: 12, borderWidth: 1, borderColor: on ? C.primary : C.field, backgroundColor: on ? C.primary : "#fff", alignItems: "center", justifyContent: "center" }}>
            <T s={12} w={800} c={on ? "#fff" : C.ink} center>{label}</T>
          </Pressable>
        );
      })}
    </Grid>
  );
}

export const inputStyle: TextStyle = { height: 46, borderRadius: 12, borderWidth: 1, borderColor: C.field, backgroundColor: "#fff", paddingHorizontal: 12, fontSize: 15, color: C.ink, width: "100%", ...font(400) };

export function Field({ label, error, bare, ...p }: TextInputProps & { label: string; error?: string; bare?: boolean }) {
  return (
    <View style={{ gap: 5 }}>
      {bare ? null : <T s={12} w={700}>{label}</T>}
      <TextInput accessibilityLabel={label} placeholderTextColor="#7b8f93" {...p}
        style={[inputStyle, p.multiline && { height: 90, textAlignVertical: "top", paddingTop: 10 }, !!error && { borderColor: C.red }]} />
      {error ? <T s={12} w={700} c={C.red}>{error}</T> : null}
    </View>
  );
}

export function Button({ label, onPress, kind = "orange", busy, height = 50, icon, size = 15 }: { label: string; onPress: () => void; kind?: "orange" | "teal" | "outline" | "plain" | "link"; busy?: boolean; height?: number; icon?: string; size?: number }) {
  const ink = kind === "orange" || kind === "teal" ? "#fff" : C.primary;
  const inner = busy ? <ActivityIndicator color={ink} /> : (
    <>
      {icon ? <Icon d={icon} size={size + 3} color={ink} weight={2.4} /> : null}
      <T s={kind === "link" ? 13 : size} w={800} c={ink} center>{label}</T>
    </>
  );
  const box: ViewStyle = { minHeight: height, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 14 };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy} onPress={onPress} style={({ pressed }) => ({ opacity: busy || pressed ? 0.75 : 1 })}>
      {kind === "orange"
        ? <LinearGradient colors={ORANGE} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={box}>{inner}</LinearGradient>
        : <View style={[box, kind === "teal" && { backgroundColor: C.primary }, kind === "outline" && { backgroundColor: "#fff", borderWidth: 1.5, borderColor: C.primary }, kind === "plain" && { backgroundColor: "#fff", borderWidth: 1, borderColor: C.field }, kind === "link" && { minHeight: 44, paddingHorizontal: 4 }]}>{inner}</View>}
    </Pressable>
  );
}

export const Row = ({ label, value, pad = 7, size = 13 }: { label: string; value: ReactNode; pad?: number; size?: number }) => (
  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10, paddingVertical: pad, borderTopWidth: 1, borderTopColor: C.rowLine }}>
    <T s={size} c={C.muted}>{label}</T>
    <T s={size} w={800} style={{ flexShrink: 1, textAlign: "right" }}>{value}</T>
  </View>
);

export function Note({ kind = "warn", children }: { kind?: "warn" | "ok" | "error"; children: ReactNode }) {
  const [bg, ink, line] = { warn: [C.amberBg, C.amber, C.amberLine], ok: [C.greenBg, "#14532d", C.greenBg], error: [C.redBg, "#991b1b", C.redBg] }[kind];
  return (
    <View accessibilityRole={kind === "error" ? "alert" : undefined} style={{ borderRadius: 12, backgroundColor: bg, borderWidth: 1, borderColor: line, paddingVertical: 9, paddingHorizontal: 12 }}>
      <T s={12} w={700} c={ink} lh={1.4}>{children}</T>
    </View>
  );
}

export const Pill = ({ text, bg = C.greenBg, ink = C.green, s = 12 }: { text: string; bg?: string; ink?: string; s?: number }) => (
  <View style={{ backgroundColor: bg, borderRadius: 20, paddingVertical: 3, paddingHorizontal: 10, alignSelf: "flex-start" }}><T s={s} w={800} c={ink}>{text}</T></View>
);

/** A tinted result box, used by the calculators. */
export const Result = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <View style={{ borderRadius: 16, backgroundColor: C.tint, padding: 12, alignItems: "center" }}>
    <T s={12} w={800} c="#0a5c6b">{label}</T>
    <T s={28} w={800} c={C.navy}>{value}</T>
    {sub ? <Muted center>{sub}</Muted> : null}
  </View>
);

/** Loading and error states, so empty data is never shown as real data. */
export function Gate({ data, error, retry, children }: { data: unknown; error: string; retry: () => void; children: () => ReactNode }) {
  if (data === undefined)
    return error ? <Card><Note kind="error">{error}</Note><Button label="Try again" kind="plain" onPress={retry} /></Card> : <ActivityIndicator size="large" color={C.primary} style={{ marginTop: 40 }} />;
  return (
    <>
      {error ? <Note>{error} Showing the last information received.</Note> : null}
      {children()}
    </>
  );
}

export const isWeb = Platform.OS === "web";
