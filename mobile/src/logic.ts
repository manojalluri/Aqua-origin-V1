// Calculations and the ready-made advisor. No AI service is used.
export type Pair = { title: string; text: string };

export const feedRate = (w: number) => (w < 3 ? 6 : w < 6 ? 4.5 : w < 10 ? 3.5 : w < 15 ? 3 : w < 22 ? 2.5 : 2.2);
/** Daily feed in KG for a seed count, assuming a survival percentage. */
export const dailyFeed = (seed: number, weightG: number, survival = 80, rate = feedRate(weightG)) => (seed * (survival / 100) * weightG) / 1000 * (rate / 100);

const RULES: [RegExp, string][] = [
  [/\b(disease|diseases|infection|virus|sick|white ?spot|white (faeces|feces|gut)|black gills?|ehp|wssv|red (body|tail|shrimp))\b/, "Disease signs"],
  [/not eating|not taking (the )?feed|eating less|stopped eating|no appetite/, "Not eating feed"],
  [/\boxygen\b|\blow do\b|\bdo (level|is low|low)\b|to the surface|surfacing|gasping/, "Low oxygen"],
  [/\bammonia\b|bad smell|smells? bad|foul smell/, "High ammonia"],
  [/\bph\b/, "High pH"],
];

export function advise(question: string, advice: Pair[], colours: Pair[], priceText: (q: string) => string): string {
  const t = " " + question.toLowerCase().replace(/[?!.,]/g, " ").replace(/\s+/g, " ") + " ";
  const find = (title: string, list = advice) => list.find((p) => p.title.toLowerCase() === title.toLowerCase())?.text;
  if (/\b(dying|dead|died|death|deaths|mortality)\b/.test(t)) return find("Shrimp dying") ?? "This is urgent. Call your technician now.";
  const exact = find(question.trim());
  if (exact) return exact;
  if (/\b(price|prices)\b|market rate|today'?s rate|rate (for|of) \d+|count rate|ధర|भाव/.test(t) && !/feed/.test(t)) return priceText(question);
  const out = RULES.filter(([r]) => r.test(t)).map(([, title]) => find(title)).filter(Boolean) as string[];
  const colour = /dark green|thick green/.test(t) ? "Dark green" : /light green/.test(t) ? "Light green" : /\bgreen\b/.test(t) ? "Dark green"
    : /\bbrown\b|\bmuddy\b/.test(t) ? "Brown" : /clear water|water (is |looks |turned )?(very )?clear/.test(t) ? "Clear" : "";
  if (colour && find(colour, colours)) out.push(find(colour, colours)!);
  // Answers an admin added are matched by their title.
  advice.forEach((p) => { if (!out.includes(p.text) && t.includes(" " + p.title.toLowerCase() + " ")) out.push(p.text); });
  if (out.length) return out.slice(0, 2).join(" ");
  if (/feed/.test(t)) return "Use the Calculators tool to work out the daily feed for your pond.";
  return "I do not have a ready answer for that. I can help with oxygen, ammonia, pH, water colour, feeding, disease signs and prices. For anything else, request a consultant call.";
}

// Moon age from a known new moon. An estimate: farmers should confirm with a panchangam.
const MONTH = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const TITHIS = ["Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi"];
export function moonOn(date: Date) {
  const noonish = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 45); // about 6:15 am in India
  let age = ((noonish - NEW_MOON) / 86400000) % MONTH;
  if (age < 0) age += MONTH;
  const n = Math.floor((age / MONTH) * 30) + 1; // 1..30
  const tithi = n === 15 ? "Pournami" : n === 30 ? "Amavasya" : `${n < 15 ? "Shukla" : "Krishna"} ${TITHIS[(n - 1) % 15]}`;
  return { n, tithi, lit: Math.round(((1 - Math.cos((2 * Math.PI * age) / MONTH)) / 2) * 100) };
}
export function nextTithi(from: Date, n: 15 | 30) {
  for (let i = 0; i < 45; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    if (moonOn(d).n === n) return d;
  }
  return null;
}

/** A crescent or gibbous shape for the moon drawing (28 x 28 box). */
export function moonShape(date: Date) {
  const noonish = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 45);
  let f = (((noonish - NEW_MOON) / 86400000) % MONTH) / MONTH;
  if (f < 0) f += 1;
  const lit = f < 0.5, c = Math.cos(2 * Math.PI * f);
  return `M14 1 A13 13 0 0 ${lit ? 1 : 0} 14 27 A${Math.max(0.1, Math.abs(c) * 13).toFixed(1)} 13 0 0 ${(c > 0) === lit ? 0 : 1} 14 1Z`;
}
export const expectedWeight = (doc: number) => (doc < 30 ? Math.max(0.5, doc / 12) : Math.min(35, 2.5 + (doc - 30) * 0.28));
export const nearestCount = (c: number, counts: number[]) => counts.reduce((a, b) => (Math.abs(b - c) < Math.abs(a - c) ? b : a), counts[0] ?? 0);
/** Rough water colour from the average colour of a photo. */
export const waterColour = (r: number, g: number, b: number) =>
  g >= r && g > b + 12 ? (g < 105 ? "Dark green" : "Light green") : r > g && g > b + 8 ? "Brown" : Math.max(r, g, b) - Math.min(r, g, b) < 28 || b >= g ? "Clear" : "";
