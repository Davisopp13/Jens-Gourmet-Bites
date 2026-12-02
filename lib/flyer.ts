// Pure flyer data and shuffle logic, shared by the flyer maker UI and its tests.

export const FLYER_SITE = "jensgourmetbites.com";
export const FLYER_URL = "https://jensgourmetbites.com";
export const FLYER_MAX_COOKIES = 12;
export const HEADLINE_MAX = 60;
export const NOTE_MAX = 80;

// Flyer page is designed at 96 CSS px per inch: US Letter is 816 x 1056.
export const PAGE_W = 816;
export const PAGE_H = 1056;

export type ThemeId = "recipe" | "bakesale" | "jar" | "market" | "simple" | "holiday";
export type LayoutId = "grid" | "hero" | "polaroid";
export type StampId = "none" | "scratch" | "small" | "fresh" | "love";

export interface Decor {
  sprinkles: boolean;
  tape: boolean;
  stamp: StampId;
  seed: number;
}

export interface FlyerLook {
  theme: ThemeId;
  layout: LayoutId;
  headline: string;
  decor: Decor;
}

export const THEMES: { id: ThemeId; name: string; swatch: [string, string, string] }[] = [
  { id: "recipe", name: "Recipe Card", swatch: ["#FFFDF6", "#EBCB8C", "#7A3B1D"] },
  { id: "bakesale", name: "Bake Sale", swatch: ["#F2C4B4", "#FFFDF6", "#B3341F"] },
  { id: "jar", name: "Cookie Jar", swatch: ["#EBCB8C", "#FBEFC4", "#4A2E1F"] },
  { id: "market", name: "Farmers Market", swatch: ["#5E7B55", "#D8E0C4", "#FFFDF6"] },
  { id: "simple", name: "Sweet & Simple", swatch: ["#FFFFFF", "#C9DCE8", "#5E7B55"] },
  { id: "holiday", name: "Holiday", swatch: ["#34462F", "#B3341F", "#F6D77B"] },
];

export const LAYOUTS: { id: LayoutId; name: string }[] = [
  { id: "grid", name: "Cookie cards" },
  { id: "hero", name: "Star cookie" },
  { id: "polaroid", name: "Snapshots" },
];

export const STAMPS: Record<Exclude<StampId, "none">, [string, string]> = {
  scratch: ["Made from", "scratch"],
  small: ["Small", "batch"],
  fresh: ["Baked", "fresh"],
  love: ["Made with", "love"],
};

const STAMP_IDS: StampId[] = ["none", "scratch", "small", "fresh", "love"];

export const HEADLINES = [
  "Fresh from Jen’s kitchen",
  "Cookie season is here",
  "Made from scratch, made with love",
  "Treat yourself to a batch",
  "Your cookie jar called",
  "Warm cookies, happy hearts",
  "Homemade goodness, by the dozen",
  "Life’s better with cookies",
];

export const HOLIDAY_HEADLINES = [
  "Cookies for the holidays",
  "Merry & bright & baked",
  "Sweet treats for the season",
  "Holiday baking, done for you",
];

export function isHolidaySeason(date: Date) {
  const month = date.getMonth();
  return month === 10 || month === 11;
}

export function headlinesFor(theme: ThemeId) {
  return theme === "holiday" ? [...HOLIDAY_HEADLINES, ...HEADLINES.slice(0, 3)] : HEADLINES;
}

export function defaultLook(date: Date): FlyerLook {
  const holiday = isHolidaySeason(date);
  return {
    theme: holiday ? "holiday" : "recipe",
    layout: "grid",
    headline: holiday ? HOLIDAY_HEADLINES[0] : HEADLINES[0],
    decor: { sprinkles: true, tape: true, stamp: "scratch", seed: 7 },
  };
}

/** What she notices at a glance: colors, layout and the big words. */
export function lookKey(look: FlyerLook) {
  return [look.theme, look.layout, look.headline].join("|");
}

function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

/**
 * A new look always changes theme, layout and headline, and avoids every
 * combination in `seen` (the looks already shown this visit) while any are left.
 * The Holiday colors only come up in November and December.
 */
export function shuffleLook(
  current: FlyerLook,
  seen: Set<string> = new Set(),
  { holiday = true, random = Math.random }: { holiday?: boolean; random?: () => number } = {},
): FlyerLook {
  const currentKey = lookKey(current);
  const themes = THEMES.filter((t) => t.id !== current.theme && (holiday || t.id !== "holiday"));
  let next: FlyerLook = current;
  for (let attempt = 0; attempt < 400; attempt++) {
    const theme = pick(themes, random).id;
    const layout = pick(LAYOUTS.filter((l) => l.id !== current.layout), random).id;
    const headlines = headlinesFor(theme).filter((h) => h !== current.headline);
    next = {
      theme,
      layout,
      headline: pick(headlines, random),
      decor: {
        sprinkles: random() < 0.7,
        tape: random() < 0.75,
        stamp: pick(STAMP_IDS, random),
        seed: Math.floor(random() * 1_000_000),
      },
    };
    const key = lookKey(next);
    if (key !== currentKey && !seen.has(key)) break;
  }
  return next;
}

/** "$22 for 16", "$22.50 for 16" */
export function flyerPrice(priceCents: number, batchSize: number) {
  const dollars = priceCents / 100;
  const amount = Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
  return batchSize > 0 ? `${amount} for ${batchSize}` : amount;
}

export interface FlyerCookieFlags {
  available_frozen: boolean;
  available_baked: boolean;
  has_pecan_option: boolean;
  is_featured: boolean;
}

export function flyerTags(p: FlyerCookieFlags) {
  const tags: string[] = [];
  if (p.is_featured) tags.push("Jen’s pick");
  if (p.available_baked) tags.push("Fresh baked");
  if (p.available_frozen) tags.push("Frozen dough");
  if (p.has_pecan_option) tags.push("Pecans optional");
  return tags;
}

/** Small deterministic random generator so the preview and exports match. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Columns and rows for a grid of `count` cookies on one page. */
export function gridShape(count: number) {
  if (count <= 1) return { cols: 1, rows: 1 };
  if (count === 2) return { cols: 2, rows: 1 };
  if (count === 3) return { cols: 3, rows: 1 };
  if (count === 4) return { cols: 2, rows: 2 };
  if (count <= 6) return { cols: 3, rows: 2 };
  if (count <= 9) return { cols: 3, rows: 3 };
  return { cols: 4, rows: 3 };
}

export const DEFAULT_ORDER_TEXT =
  "Email Jen with the cookies you’d like, how many batches, and when you need them. She’ll confirm your order and pickup time.";
