import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, BackHandler, Easing, Pressable, useWindowDimensions, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { PlusJakartaSans_400Regular } from "@expo-google-fonts/plus-jakarta-sans/400Regular";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_600SemiBold } from "@expo-google-fonts/plus-jakarta-sans/600SemiBold";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans/800ExtraBold";
import { api, loadToken, saveToken, setSignedOutHandler, useApi } from "./src/api";
import { ART } from "./src/art";
import { AppContext, Route } from "./src/nav";
import { Art, C, Icon, PATH, T } from "./src/ui";
import words from "./src/words.json";
import { Auth } from "./src/screens/auth";
import { Home } from "./src/screens/home";
import { Prices } from "./src/screens/market";
import { Requests, Sell } from "./src/screens/selling";
import { EditProfile, LanguageScreen, Notifications, Profile } from "./src/screens/account";
import { Ponds } from "./src/screens/ponds";
import { Advisor, Calculators, Consultant, Moon, News, Weather } from "./src/screens/tools";

const WORDS = words as Record<string, Record<string, string>>;
const TABS: [string, string, string][] = [
  ["home", "Home", "M3 11l9-8 9 8M5 10v10h14V10"],
  ["prices", "Prices", PATH.rupee],
  ["ponds", "Ponds", "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"],
  ["sell", "Sell", PATH.send],
  ["requests", "Requests", "M9 4h6v3H9zM9 5H6v16h12V5h-3M9 12h6M9 16h6"],
  ["profile", "Profile", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6"],
];
const BUBBLES = [[40, 14, 2800, 100], [92, 8, 2400, 700], [300, 18, 3000, 300], [338, 9, 2600, 1100], [200, 11, 3100, 900], [150, 6, 2200, 200]];

function Bubble({ left, size, duration, delay, height }: { left: number; size: number; duration: number; delay: number; height: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.sequence([Animated.delay(delay), Animated.loop(Animated.timing(v, { toValue: 1, duration, easing: Easing.in(Easing.quad), useNativeDriver: true }))]);
    run.start();
    return () => run.stop();
  }, [v, duration, delay]);
  return <Animated.View style={{ position: "absolute", left, bottom: -20, width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: "rgba(255,255,255,0.7)", opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.5, 0] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.66] }) }] }} />;
}

/** The opening animation from the design: the logo drops in, a prawn swims in, the name rises. */
function Splash({ done }: { done: () => void }) {
  const { width, height } = useWindowDimensions();
  const t = useRef(new Animated.Value(0)).current; // 0..1 over 3.4 seconds
  const wiggle = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([0, 1].map((to) => Animated.timing(wiggle, { toValue: to ? 0 : 1, duration: 450, easing: Easing.inOut(Easing.ease), useNativeDriver: true }))));
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (!live) return;
      if (still) t.setValue(0.6); else loop.start();
      Animated.timing(t, { toValue: 1, duration: still ? 1200 : 3400, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => finished && done());
    });
    return () => { live = false; loop.stop(); };
  }, [t, wiggle, done]);
  const at = (inputRange: number[], outputRange: any[]) => t.interpolate({ inputRange, outputRange, extrapolate: "clamp" });
  const x = (px: number) => (px / 390) * width, y = (px: number) => (px / 844) * height;

  return (
    <Animated.View accessibilityLabel="Aqua Origin is opening" style={{ flex: 1, opacity: at([0, 0.8, 1], [1, 1, 0]) }}>
      <LinearGradient colors={["#12b5b0", "#0c7c8c", "#062f3a"]} locations={[0, 0.42, 1]} start={{ x: 0.35, y: 0 }} end={{ x: 0.65, y: 1 }} style={{ flex: 1, overflow: "hidden" }}>
        {BUBBLES.map(([left, size, duration, delay]) => <Bubble key={left} left={x(left)} size={size} duration={duration} delay={delay} height={height} />)}
        <Animated.View style={{ position: "absolute", left: width / 2 - 60, top: y(210), width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: "#fff", opacity: at([0, 0.14, 0.18, 0.44], [0, 0, 0.7, 0]), transform: [{ scale: at([0.14, 0.44], [0.6, 2.1]) }] }} />
        <Animated.View style={{ position: "absolute", left: width / 2 - 60, top: y(210), width: 120, height: 120, borderRadius: 40, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", boxShadow: "0px 24px 44px -18px rgba(0,0,0,0.5)", opacity: at([0, 0.14], [0, 1]), transform: [{ translateY: at([0, 0.14, 0.2, 0.26], [-130, 10, -4, 0]) }, { scale: at([0, 0.14, 0.2, 0.26], [0.4, 1.08, 0.98, 1]) }] }}>
          <Art xml={ART.logo} width={86} height={86} />
        </Animated.View>
        <Animated.View style={{ position: "absolute", left: width / 2 - 99, top: y(348), opacity: at([0, 0.08, 0.12], [0, 0, 1]), transform: [{ translateX: at([0.08, 0.26, 0.4, 0.5], [300, 120, -20, 0]) }, { translateY: at([0.08, 0.26, 0.4, 0.5], [70, -34, 14, 0]) }, { rotate: at([0.08, 0.26, 0.4, 0.5], ["24deg", "-14deg", "10deg", "0deg"]) }] }}>
          <Animated.View style={{ transform: [{ rotate: wiggle.interpolate({ inputRange: [0, 1], outputRange: ["-4deg", "6deg"] }) }] }}>
            <Art xml={ART.prawn} width={198} height={168} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={{ position: "absolute", left: 0, right: 0, top: y(536), alignItems: "center", gap: 8, opacity: at([0, 0.34, 0.5], [0, 0, 1]), transform: [{ translateY: at([0.34, 0.5], [22, 0]) }] }}>
          <T s={36} w={800} c="#fff" style={{ letterSpacing: -0.7 }}><T s={36} w={800} c={C.peach}>Aqua</T> Origin</T>
          <T s={11} w={700} c="#cdeeec" style={{ letterSpacing: 3 }}>PRICE · SELL · TRACK</T>
        </Animated.View>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}><Art xml={ART.splashWave} width={width} height={110} /></View>
      </LinearGradient>
    </Animated.View>
  );
}

/** Soft blue and coral tints behind every signed-in screen. */
function Backdrop() {
  return (
    <Svg style={{ position: "absolute", left: 0, top: 0 }} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <RadialGradient id="blue" cx="0%" cy="0%" rx="90%" ry="45%"><Stop offset="0" stopColor="#e3f0ff" /><Stop offset="1" stopColor="#e3f0ff" stopOpacity="0" /></RadialGradient>
        <RadialGradient id="coral" cx="100%" cy="100%" rx="90%" ry="45%"><Stop offset="0" stopColor="#fff0ea" /><Stop offset="1" stopColor="#fff0ea" stopOpacity="0" /></RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#blue)" />
      <Rect width="100%" height="100%" fill="url(#coral)" />
    </Svg>
  );
}

function Signed({ signOut, lang, setLang }: { signOut: () => void; lang: string; setLang: (l: string) => void }) {
  const [stack, setStack] = useState<Route[]>([{ name: "home" }]);
  const route = stack[stack.length - 1];
  const me = useApi<{ name: string; unread: number }>("farmer/me", 15000);
  const farm = useApi<{ content: Record<string, any> }>("farmer/farm");
  const insets = useSafeAreaInsets();

  const back = useCallback(() => setStack((x) => (x.length > 1 ? x.slice(0, -1) : x)), []);
  const go = useCallback((name: string, params?: any) => {
    const root = TABS.some(([t]) => t === name);
    setStack((x) => (root ? [{ name, params }] : [...x, { name, params }]));
  }, []);
  // Android back button goes to the previous screen before leaving the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (stack.length > 1) { back(); return true; }
      if (route.name !== "home") { setStack([{ name: "home" }]); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, route.name, back]);

  const overrides = farm.data?.content[`words_${lang}`] as Record<string, string> | undefined;
  const t = useCallback((en: string) => (lang === "en" ? en : overrides?.[en] || WORDS[en]?.[lang] || en), [lang, overrides]);
  const app = useMemo(() => ({ go, back, t, lang, setLang, signOut }), [go, back, t, lang, setLang, signOut]);

  const p = route.params ?? {};
  const screen = {
    home: <Home />, prices: <Prices />, ponds: <Ponds />, sell: <Sell key={`${p.count}-${p.qty}`} count={p.count} qty={p.qty} />,
    requests: <Requests key={`${p.open}-${p.sent}`} open={p.open} sent={p.sent} />, profile: <Profile />,
    editProfile: <EditProfile />, notifications: <Notifications />, language: <LanguageScreen />, advisor: <Advisor />,
    calculators: <Calculators />, weather: <Weather />, moon: <Moon />, news: <News />, consultant: <Consultant />,
  }[route.name];

  return (
    <AppContext.Provider value={app}>
      <View style={{ flex: 1, backgroundColor: C.bg, paddingLeft: insets.left, paddingRight: insets.right }}>
        <Backdrop />
        <View style={{ backgroundColor: "#fff", borderBottomLeftRadius: 24, borderBottomRightRadius: 24, boxShadow: "0px 8px 24px -14px rgba(15,23,42,0.22)", paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 14, flexDirection: "row", alignItems: "center", gap: 10, zIndex: 2 }}>
          <Art xml={ART.logo} width={36} height={36} />
          <T s={22} w={800} c="#0b7285" style={{ flex: 1 }}><T s={22} w={800} c="#d9480f">Aqua</T> Origin</T>
          <Pressable accessibilityRole="button" accessibilityLabel={`Notifications, ${me.data?.unread ?? 0} unread`} onPress={() => route.name !== "notifications" && go("notifications")} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: "#e2e8f0", alignItems: "center", justifyContent: "center" }}>
            <Icon d={PATH.bell} size={20} color={C.navy} />
            {me.data?.unread ? <View style={{ position: "absolute", top: -2, right: -2, minWidth: 19, height: 19, borderRadius: 10, backgroundColor: C.coralDark, borderWidth: 2, borderColor: "#fff", alignItems: "center", justifyContent: "center", paddingHorizontal: 3 }}><T s={10} w={800} c="#fff">{me.data.unread > 9 ? "9+" : me.data.unread}</T></View> : null}
          </Pressable>
        </View>
        <View style={{ flex: 1 }}>{screen}</View>
        <View style={{ flexDirection: "row", backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6, paddingHorizontal: 4, paddingBottom: Math.max(10, insets.bottom) }}>
          {TABS.map(([name, label, icon]) => {
            const on = route.name === name;
            const sell = name === "sell";
            const size = sell ? 46 : 30;
            return (
              <Pressable key={name} accessibilityRole="tab" accessibilityLabel={t(label)} accessibilityState={{ selected: on }} onPress={() => go(name)} style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "flex-end", gap: 3 }}>
                <View style={{ width: sell ? 46 : 40, height: size, borderRadius: size / 2, marginTop: sell ? -22 : 0, backgroundColor: sell ? C.coral : on ? "#d3f0ee" : "transparent", alignItems: "center", justifyContent: "center", boxShadow: sell ? "0px 10px 18px -8px rgba(207,61,28,0.8)" : undefined }}>
                  <Icon d={icon} size={19} weight={2.1} color={sell ? "#fff" : on ? C.primary : C.muted} />
                </View>
                <T s={10} w={800} c={sell ? C.coralDark : on ? C.primary : C.muted} numberOfLines={1}>{t(label)}</T>
              </Pressable>
            );
          })}
        </View>
      </View>
    </AppContext.Provider>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [animated, setAnimated] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [lang, setLangState] = useState("en");
  const [fonts, fontError] = useFonts({ PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold });

  useEffect(() => {
    setSignedOutHandler(() => setSignedIn(false));
    Promise.all([loadToken(), AsyncStorage.getItem("ao_lang")])
      .then(([token, saved]) => { setSignedIn(!!token); if (saved) setLangState(saved); })
      .finally(() => setReady(true));
  }, []);
  const setLang = useCallback((l: string) => { setLangState(l); AsyncStorage.setItem("ao_lang", l).catch(() => {}); }, []);
  const signOut = useCallback(async () => {
    await api("auth/logout", "POST").catch(() => {});
    await saveToken(null);
    setSignedIn(false);
  }, []);
  const done = useCallback(() => setAnimated(true), []);

  if (!fonts && !fontError) return <View style={{ flex: 1, backgroundColor: "#0c7c8c" }} />;
  return (
    <SafeAreaProvider>
      <StatusBar style={ready && animated && signedIn ? "dark" : "light"} />
      {!ready || !animated ? <Splash done={done} /> : signedIn ? <Signed signOut={signOut} lang={lang} setLang={setLang} /> : <Auth onSignedIn={() => setSignedIn(true)} />}
    </SafeAreaProvider>
  );
}
