// Farm-content constants shared by the server and the admin pages.
export const MARKETS = ["Bhimavaram", "Nellore", "Kakinada", "Ongole"] as const;
export const COUNTS_VANNAMEI = [30, 40, 50, 60, 70, 80, 90, 100] as const;
export const COUNTS_TIGER = [20, 30, 40, 50] as const;

export const CALL_TOPICS = ["Harvest timing", "Price offer", "Transport", "Pond problem"] as const;
export const CALL_SLOTS = ["Morning", "Afternoon", "Evening"] as const;
export const CALL_STATUS_LABEL = { requested: "Requested", assigned: "Assigned", completed: "Completed", cancelled: "Cancelled" } as const;
export type CallStatus = keyof typeof CALL_STATUS_LABEL;

export const ARTICLE_CATEGORIES = ["Pond care", "Biosecurity", "Harvest"] as const;

export const LANGUAGES = [
  ["te", "Telugu"], ["hi", "Hindi"], ["ta", "Tamil"], ["ml", "Malayalam"], ["or", "Odia"], ["bn", "Bengali"], ["kn", "Kannada"],
] as const;

export type Pair = { title: string; text: string };

/** General starting guidance. Admins can replace it; have a technician review it. */
export const DEFAULT_ADVICE: Pair[] = [
  { title: "Low oxygen", text: "Run all aerators now and cut or stop feeding until oxygen recovers. Test again before sunrise, when it is lowest, and call your technician if shrimp come to the surface." },
  { title: "High ammonia", text: "Reduce feed, remove leftover feed and sludge where you can, and keep aeration strong. Exchange water only if your source water is tested and safe." },
  { title: "High pH", text: "Test pH in the morning and evening. A large swing often points to a heavy algae bloom. Avoid overfeeding and ask your technician about correcting it safely." },
  { title: "Not eating feed", text: "Check the trays and reduce feed until they eat normally again. Test oxygen, ammonia and pH today. If feeding has not recovered by tomorrow, call your technician." },
  { title: "Disease signs", text: "Do not move water, nets or equipment between ponds. Get a technician or lab to check a sample today. Add no medicine without their advice." },
  { title: "Shrimp dying", text: "This is urgent. Run all aerators, stop feeding and call your technician now. Keep a few affected shrimp for testing and do not release pond water." },
];
export const DEFAULT_COLOURS: Pair[] = [
  { title: "Light green", text: "Usually a healthy plankton bloom. Keep your routine and test the water daily." },
  { title: "Dark green", text: "The bloom may be too dense. Reduce feed a little and add night aeration." },
  { title: "Brown", text: "Often diatoms, which can be fine. If it turns muddy, check the pond bottom and test the water." },
  { title: "Clear", text: "Very little plankton. Ask your technician about building the bloom." },
];
export type FeedRow = { a: string; b: string; c: string };
export const rows = (list: string[][]): FeedRow[] => list.map(([a, b, c]) => ({ a, b, c }));
export const DEFAULT_SHRIMP_FEED = rows([["1–30", "0.5–2.5 g", "8–5%"], ["31–45", "2.5–7 g", "5–4%"], ["46–60", "7–11 g", "4–3%"], ["61–75", "11–15 g", "3%"], ["76–90", "15–19 g", "2.5%"], ["91–105", "19–23 g", "2.5–2.2%"], ["106–120", "23–28 g", "2.2%"]]);
export const DEFAULT_FISH_FEED = rows([["5–20 g", "Fry", "6–8%"], ["20–50 g", "Fingerling", "5%"], ["50–100 g", "Juvenile", "4%"], ["100–250 g", "Growing", "3%"], ["250–500 g", "Growing", "2.5%"], ["500 g +", "Grow-out", "2%"]]);
export const DEFAULT_MOON = {
  amavasya: "Moulting is often higher around Amavasya. Watch the check trays and keep night aeration strong.",
  pournami: "Moulting is often higher around Pournami. Avoid harvesting soft shrimp.",
};
