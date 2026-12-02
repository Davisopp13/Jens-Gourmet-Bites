"use client";

/* eslint-disable @next/next/no-img-element -- plain <img> with crossOrigin keeps photos in the downloads */
import { useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode, type Ref } from "react";
import { Berkshire_Swash } from "next/font/google";
import QRCode from "qrcode";
import {
  DEFAULT_ORDER_TEXT,
  FLYER_SITE,
  FLYER_URL,
  PAGE_H,
  PAGE_W,
  STAMPS,
  flyerPrice,
  flyerTags,
  gridShape,
  seeded,
  type FlyerLook,
  type ThemeId,
} from "@/lib/flyer";

const brandFont = Berkshire_Swash({ weight: "400", subsets: ["latin"], display: "swap" });

/**
 * Hidden sample of every flyer font. Downloads embed fonts by name, and the
 * flyer itself names them through CSS variables, so the sampler is what lets
 * the PDF and picture keep the real lettering.
 */
export function FlyerFontSampler({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} aria-hidden="true" style={{ position: "fixed", left: -9999, top: 0, opacity: 0, pointerEvents: "none" }}>
      <span className="font-cat-hand">a</span>
      <span className="font-cat-display">a</span>
      <span className="font-cat-body">a</span>
      <span className={brandFont.className}>a</span>
    </div>
  );
}

const DISPLAY = "var(--font-young-serif), Georgia, serif";
const HAND = "var(--font-caveat), cursive";
const BODY = "var(--font-lora), Georgia, serif";

export interface FlyerCookie {
  id: string;
  name: string;
  description: string;
  price_cents: number;
  batch_size: number;
  has_pecan_option: boolean;
  available_frozen: boolean;
  available_baked: boolean;
  is_featured: boolean;
  /** Photo ready for the page (usually a data URL), or null for the cookie drawing. */
  photo: string | null;
  /** True when the photo is a cross-site address that needs crossOrigin to export. */
  photoCrossOrigin?: boolean;
}

export interface FlyerContact {
  publicEmail: string;
  serviceArea: string;
  orderInstructions: string;
  fulfillmentInfo: string;
}

interface Palette {
  page: CSSProperties;
  padTop: number;
  ink: string;
  brand: string;
  headline: string;
  headlineFont: "hand" | "display";
  accent: string;
  cards: string[];
  cardInk: string;
  cardBorder: string;
  cardRadius: number;
  photoBg: string;
  tagBg: string;
  tagInk: string;
  price: string;
  footerBg: string;
  footerInk: string;
  footerBorder: string;
  noteBg: string;
  noteInk: string;
  sprinkles: string[];
  snow: boolean;
  stamp: string;
}

const PALETTES: Record<ThemeId, Palette> = {
  recipe: {
    page: {
      backgroundColor: "#FBF1DC",
      backgroundImage: "url('/images/notebook-paper.webp')",
      backgroundSize: `${PAGE_W}px auto`,
    },
    padTop: 52,
    ink: "#4A2E1F",
    brand: "#4A2E1F",
    headline: "#7A3B1D",
    headlineFont: "hand",
    accent: "#7A3B1D",
    cards: ["#EBCB8C", "#D8E0C4", "#F2C4B4", "#C9DCE8"],
    cardInk: "#4A2E1F",
    cardBorder: "none",
    cardRadius: 6,
    photoBg: "rgba(255,253,246,.65)",
    tagBg: "#FFFDF6",
    tagInk: "#4A2E1F",
    price: "#4A2E1F",
    footerBg: "#FFFDF6",
    footerInk: "#4A2E1F",
    footerBorder: "2px solid rgba(74,46,31,.18)",
    noteBg: "#F6D77B",
    noteInk: "#4A2E1F",
    sprinkles: ["#B3341F", "#5E7B55", "#F6D77B", "#C9DCE8", "#F2C4B4"],
    snow: false,
    stamp: "#B3341F",
  },
  bakesale: {
    page: {
      backgroundColor: "#FFF5EF",
      backgroundImage:
        "linear-gradient(90deg, rgba(179,52,31,.13) 50%, transparent 50%), linear-gradient(rgba(179,52,31,.13) 50%, transparent 50%)",
      backgroundSize: "44px 44px",
    },
    padTop: 52,
    ink: "#4A2E1F",
    brand: "#4A2E1F",
    headline: "#B3341F",
    headlineFont: "hand",
    accent: "#B3341F",
    cards: ["#FFFDF6"],
    cardInk: "#4A2E1F",
    cardBorder: "3px dashed #B3341F",
    cardRadius: 14,
    photoBg: "#F9DDD1",
    tagBg: "#F2C4B4",
    tagInk: "#4A2E1F",
    price: "#B3341F",
    footerBg: "#FFFDF6",
    footerInk: "#4A2E1F",
    footerBorder: "3px solid #B3341F",
    noteBg: "#B3341F",
    noteInk: "#FFFDF6",
    sprinkles: ["#B3341F", "#F6D77B", "#5E7B55", "#F2C4B4"],
    snow: false,
    stamp: "#B3341F",
  },
  jar: {
    page: {
      backgroundColor: "#EBCB8C",
      backgroundImage: "radial-gradient(#FBEFC4 22%, transparent 24%)",
      backgroundSize: "34px 34px",
    },
    padTop: 52,
    ink: "#4A2E1F",
    brand: "#7A3B1D",
    headline: "#4A2E1F",
    headlineFont: "display",
    accent: "#7A3B1D",
    cards: ["#FFFDF6", "#FBEFC4"],
    cardInk: "#4A2E1F",
    cardBorder: "3px solid #4A2E1F",
    cardRadius: 22,
    photoBg: "#F6E3B6",
    tagBg: "#EBCB8C",
    tagInk: "#4A2E1F",
    price: "#7A3B1D",
    footerBg: "#FFFDF6",
    footerInk: "#4A2E1F",
    footerBorder: "3px solid #4A2E1F",
    noteBg: "#4A2E1F",
    noteInk: "#FBEFC4",
    sprinkles: ["#7A3B1D", "#F2C4B4", "#5E7B55", "#FFFDF6"],
    snow: false,
    stamp: "#7A3B1D",
  },
  market: {
    page: { backgroundColor: "#FFF7ED" },
    padTop: 84,
    ink: "#34462F",
    brand: "#34462F",
    headline: "#5E7B55",
    headlineFont: "display",
    accent: "#5E7B55",
    cards: ["#FFFDF6"],
    cardInk: "#34462F",
    cardBorder: "2px solid #8AA67B",
    cardRadius: 8,
    photoBg: "#E6EDDA",
    tagBg: "#D8E0C4",
    tagInk: "#34462F",
    price: "#7A3B1D",
    footerBg: "#5E7B55",
    footerInk: "#FFFDF6",
    footerBorder: "none",
    noteBg: "#F6D77B",
    noteInk: "#34462F",
    sprinkles: ["#5E7B55", "#F6D77B", "#F2C4B4", "#7A3B1D"],
    snow: false,
    stamp: "#5E7B55",
  },
  simple: {
    page: { backgroundColor: "#FFFFFF" },
    padTop: 56,
    ink: "#2B1D14",
    brand: "#41583B",
    headline: "#2B1D14",
    headlineFont: "display",
    accent: "#5E7B55",
    cards: ["#FFFFFF"],
    cardInk: "#2B1D14",
    cardBorder: "1.5px solid #D3C3A5",
    cardRadius: 12,
    photoBg: "#F4F7EE",
    tagBg: "#F4F7EE",
    tagInk: "#41583B",
    price: "#5E7B55",
    footerBg: "#F4F7EE",
    footerInk: "#2B1D14",
    footerBorder: "none",
    noteBg: "#E6EDDA",
    noteInk: "#283725",
    sprinkles: ["#C9DCE8", "#D8E0C4", "#F2C4B4", "#EBCB8C"],
    snow: false,
    stamp: "#5E7B55",
  },
  holiday: {
    page: { backgroundColor: "#FFFDF6" },
    padTop: 58,
    ink: "#283725",
    brand: "#34462F",
    headline: "#B3341F",
    headlineFont: "display",
    accent: "#B3341F",
    cards: ["#E6EDDA", "#FBEFC4", "#F9DDD1"],
    cardInk: "#283725",
    cardBorder: "2px solid #34462F",
    cardRadius: 12,
    photoBg: "#FFFDF6",
    tagBg: "#FFFDF6",
    tagInk: "#34462F",
    price: "#B3341F",
    footerBg: "#34462F",
    footerInk: "#FFFDF6",
    footerBorder: "none",
    noteBg: "#B3341F",
    noteInk: "#FFFDF6",
    sprinkles: ["#B3341F", "#5E7B55", "#F6D77B"],
    snow: true,
    stamp: "#B3341F",
  },
};

export const themePageColor = (theme: ThemeId) => PALETTES[theme].page.backgroundColor as string;

/** Size that follows the page's fit factor so crowded flyers shrink to one page. */
const k = (n: number) => `calc(var(--k) * ${n}px)`;
/** Same idea for the heading and the order details, which shrink separately from the cookies. */
const kf = (n: number) => `calc(var(--kf) * ${n}px)`;

const clamp = (lines: number): CSSProperties => ({
  display: "-webkit-box",
  WebkitLineClamp: lines,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
});

function tierFor(count: number) {
  if (count <= 1) return { name: 40, price: 40, tag: 15, desc: 17, descLines: 5, pad: 22 };
  if (count <= 3) return { name: 28, price: 32, tag: 13, desc: 14, descLines: 4, pad: 16 };
  if (count <= 4) return { name: 25, price: 30, tag: 12.5, desc: 13, descLines: 2, pad: 14 };
  if (count <= 6) return { name: 21, price: 26, tag: 11.5, desc: 0, descLines: 0, pad: 12 };
  if (count <= 9) return { name: 18, price: 23, tag: 10.5, desc: 0, descLines: 0, pad: 10 };
  return { name: 16, price: 21, tag: 10, desc: 0, descLines: 0, pad: 9 };
}

function CookieArt({ bg }: { bg: string }) {
  return (
    <div style={{ position: "absolute", inset: 0, background: bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg viewBox="0 0 120 120" style={{ width: "62%", height: "62%" }} aria-hidden="true">
        <circle cx="60" cy="62" r="46" fill="#B9773A" />
        <circle cx="58" cy="58" r="44" fill="#D9A15E" />
        <path d="M30 44c8-10 20-16 34-15" stroke="#EBC488" strokeWidth="5" strokeLinecap="round" fill="none" />
        {[
          [40, 62, 6],
          [62, 44, 5],
          [74, 70, 6.5],
          [52, 80, 5],
          [80, 50, 4],
          [36, 44, 3.5],
          [64, 64, 3.5],
        ].map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="#4A2E1F" />
        ))}
        <circle cx="96" cy="26" r="4" fill="#D9A15E" />
        <circle cx="104" cy="38" r="2.5" fill="#D9A15E" />
      </svg>
    </div>
  );
}

function Photo({ cookie, bg, style }: { cookie: FlyerCookie; bg: string; style?: CSSProperties }) {
  return (
    <div style={{ position: "relative", overflow: "hidden", background: bg, ...style }}>
      {cookie.photo ? (
        <img
          src={cookie.photo}
          alt=""
          crossOrigin={cookie.photoCrossOrigin ? "anonymous" : undefined}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <CookieArt bg={bg} />
      )}
    </div>
  );
}

function Tape({ style }: { style: CSSProperties }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        zIndex: 3,
        height: 26,
        width: 96,
        backgroundImage: "url('/images/masking-tape.webp')",
        backgroundSize: "100% 100%",
        opacity: 0.92,
        ...style,
      }}
    />
  );
}

function Tags({ cookie, p, size, center }: { cookie: FlyerCookie; p: Palette; size: number; center?: boolean }) {
  const tags = flyerTags(cookie);
  if (!tags.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: center ? "center" : undefined, gap: k(4), marginTop: k(5) }}>
      {tags.map((t) => (
        <span
          key={t}
          style={{
            background: p.tagBg,
            color: p.tagInk,
            borderRadius: 999,
            padding: `${k(2)} ${k(7)}`,
            fontSize: k(size),
            fontWeight: 700,
            lineHeight: 1.25,
            whiteSpace: "nowrap",
          }}
        >
          {t}
        </span>
      ))}
    </div>
  );
}

function Price({ cookie, p, size }: { cookie: FlyerCookie; p: Palette; size: number }) {
  return (
    <div style={{ fontFamily: HAND, fontWeight: 700, fontSize: k(size), lineHeight: 1, color: p.price, marginTop: k(4) }}>
      {flyerPrice(cookie.price_cents, cookie.batch_size)}
    </div>
  );
}

function Name({ children, size, font = DISPLAY }: { children: ReactNode; size: number; font?: string }) {
  return <div style={{ fontFamily: font, fontSize: k(size), lineHeight: 1.12 }}>{children}</div>;
}

function GridLayout({ cookies, p, look }: { cookies: FlyerCookie[]; p: Palette; look: FlyerLook }) {
  const { cols, rows } = gridShape(cookies.length);
  const t = tierFor(cookies.length);
  const single = cookies.length === 1;
  const rand = seeded(look.decor.seed + 11);
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        gap: k(cookies.length > 6 ? 14 : 20),
        height: "100%",
      }}
    >
      {cookies.map((c, i) => {
        const tilt = look.decor.tape ? (rand() - 0.5) * 8 : 0;
        return (
          <div key={c.id} style={{ position: "relative", minWidth: 0, minHeight: 0 }}>
            {look.decor.tape && <Tape style={{ top: -11, left: "50%", marginLeft: -48, transform: `rotate(${tilt}deg)` }} />}
            <div
              data-fit
              style={{
                height: "100%",
                display: "flex",
                flexDirection: single ? "row" : "column",
                gap: k(single ? 22 : 8),
                background: p.cards[i % p.cards.length],
                color: p.cardInk,
                border: p.cardBorder,
                borderRadius: p.cardRadius,
                padding: k(t.pad),
                overflow: "hidden",
                boxShadow: "0 4px 10px rgba(40,22,10,.16)",
              }}
            >
              <Photo
                cookie={c}
                bg={p.photoBg}
                style={single ? { flex: "0 0 54%", borderRadius: p.cardRadius / 2 } : { flex: "1 1 0", minHeight: "36%", borderRadius: p.cardRadius / 2 }}
              />
              <div style={{ flex: "none", minWidth: 0, ...(single ? { flex: "1 1 0", display: "flex", flexDirection: "column", justifyContent: "center" } : {}) }}>
                <Name size={t.name}>{c.name}</Name>
                <Price cookie={c} p={p} size={t.price} />
                {t.desc > 0 && c.description && (
                  <p style={{ fontSize: k(t.desc), lineHeight: 1.4, marginTop: k(6), ...clamp(t.descLines) }}>{c.description}</p>
                )}
                <Tags cookie={c} p={p} size={t.tag} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function HeroLayout({ cookies, p, look }: { cookies: FlyerCookie[]; p: Palette; look: FlyerLook }) {
  const heroIndex = Math.max(0, cookies.findIndex((c) => c.is_featured));
  const hero = cookies[heroIndex];
  const rest = cookies.filter((_, i) => i !== heroIndex);
  const listCols = rest.length <= 3 ? Math.max(1, rest.length) : 2;
  const listRows = Math.ceil(rest.length / listCols);
  const heroShare = rest.length === 0 ? 100 : rest.length <= 3 ? 56 : rest.length <= 7 ? 46 : 36;
  const nameSize = rest.length <= 3 ? 24 : rest.length <= 7 ? 20 : 17;
  const crowded = rest.length > 5;
  const stacked = rest.length === 2 || rest.length === 3;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: k(18), height: "100%" }}>
      <div style={{ position: "relative", flex: `0 0 ${heroShare}%`, minHeight: 0 }}>
        {look.decor.tape && <Tape style={{ top: -12, left: 34, transform: "rotate(-8deg)" }} />}
        {look.decor.tape && <Tape style={{ top: -12, right: 34, transform: "rotate(7deg)" }} />}
        <div
          data-fit-hero
          style={{
            // The star cookie shrinks on its own so a long list doesn't make it tiny.
            ["--k" as string]: "var(--kh)",
            height: "100%",
            display: "flex",
            gap: k(24),
            background: p.cards[0],
            color: p.cardInk,
            border: p.cardBorder,
            borderRadius: p.cardRadius,
            padding: k(20),
            overflow: "hidden",
            boxShadow: "0 6px 14px rgba(40,22,10,.18)",
          }}
        >
          <Photo cookie={hero} bg={p.photoBg} style={{ flex: "0 0 52%", borderRadius: p.cardRadius / 2 }} />
          <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <div style={{ fontFamily: HAND, fontWeight: 700, fontSize: k(26), color: p.accent, lineHeight: 1 }}>
              {hero.is_featured ? "Jen’s favorite" : "Star of the show"}
            </div>
            <Name size={rest.length ? 34 : 42}>{hero.name}</Name>
            <Price cookie={hero} p={p} size={rest.length ? 36 : 44} />
            {hero.description && (
              <p style={{ fontSize: k(rest.length ? 14 : 17), lineHeight: 1.45, marginTop: k(8), ...clamp(crowded ? 3 : 4) }}>
                {hero.description}
              </p>
            )}
            <Tags cookie={hero} p={p} size={13} />
          </div>
        </div>
      </div>
      {rest.length > 0 && (
        <div
          style={{
            flex: "1 1 0",
            minHeight: 0,
            display: "grid",
            gridTemplateColumns: `repeat(${listCols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${listRows}, minmax(0, 1fr))`,
            gap: `${k(crowded ? 8 : 10)} ${k(14)}`,
          }}
        >
          {rest.map((c, i) => (
            <div
              key={c.id}
              data-fit
              style={{
                display: "flex",
                flexDirection: stacked ? "column" : "row",
                alignItems: "center",
                justifyContent: stacked ? "center" : undefined,
                textAlign: stacked ? "center" : undefined,
                gap: k(stacked ? 8 : 12),
                minHeight: 0,
                overflow: "hidden",
                background: p.cards[(i + 1) % p.cards.length],
                color: p.cardInk,
                border: p.cardBorder,
                borderRadius: p.cardRadius,
                padding: k(8),
              }}
            >
              <Photo
                cookie={c}
                bg={p.photoBg}
                style={
                  stacked
                    ? { width: k(110), height: k(110), flex: "none", borderRadius: 999 }
                    : { height: "100%", maxHeight: 110, aspectRatio: "1 / 1", flex: "none", borderRadius: 999 }
                }
              />
              <div style={{ minWidth: 0, flex: stacked ? "none" : "1 1 0", width: stacked ? "100%" : undefined }}>
                <Name size={nameSize}>{c.name}</Name>
                {crowded ? (
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: k(8), marginTop: k(2) }}>
                    <span style={{ fontFamily: HAND, fontWeight: 700, fontSize: k(nameSize + 3), color: p.price, lineHeight: 1 }}>
                      {flyerPrice(c.price_cents, c.batch_size)}
                    </span>
                    <span style={{ fontSize: k(11.5), fontWeight: 600, lineHeight: 1.2 }}>{flyerTags(c).join(" · ")}</span>
                  </div>
                ) : (
                  <>
                    <Price cookie={c} p={p} size={nameSize + 4} />
                    <Tags cookie={c} p={p} size={11} center={stacked} />
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PolaroidLayout({ cookies, p, look }: { cookies: FlyerCookie[]; p: Palette; look: FlyerLook }) {
  const count = cookies.length;
  const { cols, rows } = count === 1 ? { cols: 1, rows: 1 } : gridShape(count);
  const t = tierFor(count);
  const rand = seeded(look.decor.seed + 3);
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        gap: `${k(count > 6 ? 18 : 26)} ${k(count > 6 ? 16 : 24)}`,
        height: "100%",
        padding: `${k(8)} ${k(count === 1 ? 110 : 6)}`,
      }}
    >
      {cookies.map((c) => {
        const turn = (rand() - 0.5) * (count > 9 ? 5 : 7);
        const tapeTurn = (rand() - 0.5) * 14;
        return (
          <div key={c.id} style={{ position: "relative", minWidth: 0, minHeight: 0, transform: `rotate(${turn}deg)` }}>
            <Tape style={{ top: -12, left: "50%", marginLeft: -48, transform: `rotate(${tapeTurn}deg)` }} />
            <div
              data-fit
              style={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                background: "#FFFFFF",
                color: "#2B1D14",
                padding: `${k(t.pad)} ${k(t.pad)} ${k(t.pad * 0.8)}`,
                boxShadow: "0 6px 14px rgba(40,22,10,.28)",
                overflow: "hidden",
              }}
            >
              <Photo cookie={c} bg={p.photoBg} style={{ flex: "1 1 0", minHeight: "40%" }} />
              <div style={{ flex: "none", textAlign: "center", paddingTop: k(6) }}>
                <Name size={t.price + 2} font={HAND}>
                  <span style={{ fontWeight: 700 }}>{c.name}</span>
                </Name>
                <div style={{ fontFamily: DISPLAY, fontSize: k(Math.max(12, t.name * 0.72)), color: p.price, marginTop: k(2) }}>
                  {flyerPrice(c.price_cents, c.batch_size)}
                </div>
                {flyerTags(c).length > 0 && (
                  <div style={{ fontSize: k(t.tag), lineHeight: 1.3, marginTop: k(3), color: "#5C4636", fontWeight: 600 }}>
                    {flyerTags(c).join(" · ")}
                  </div>
                )}
                {t.desc > 0 && c.description && (
                  <p style={{ fontSize: k(t.desc), lineHeight: 1.4, marginTop: k(4), ...clamp(t.descLines) }}>{c.description}</p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Snowflake({ size, color }: { size: number; color: string }) {
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden="true">
      {[0, 60, 120].map((a) => (
        <g key={a} transform={`rotate(${a})`} stroke={color} strokeWidth="1.6" strokeLinecap="round">
          <line x1="0" y1="-10" x2="0" y2="10" />
          <line x1="-3" y1="-7" x2="0" y2="-4" />
          <line x1="3" y1="-7" x2="0" y2="-4" />
          <line x1="-3" y1="7" x2="0" y2="4" />
          <line x1="3" y1="7" x2="0" y2="4" />
        </g>
      ))}
    </svg>
  );
}

function Decorations({ look, p, theme }: { look: FlyerLook; p: Palette; theme: ThemeId }) {
  const pieces = useMemo(() => {
    const rand = seeded(look.decor.seed);
    return Array.from({ length: 60 }, () => ({
      x: rand() * PAGE_W,
      y: rand() * PAGE_H,
      r: rand() * 180,
      c: p.sprinkles[Math.floor(rand() * p.sprinkles.length)],
      flake: p.snow && rand() < 0.4,
      s: 0.7 + rand() * 0.7,
    })).filter((s) => !(s.y > 40 && s.y < 250 && s.x > 130 && s.x < 690)); // keep the heading clear
  }, [look.decor.seed, p]);
  return (
    <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {theme === "market" && (
        <>
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 40,
              background: "repeating-linear-gradient(90deg, #5E7B55 0 51px, #D8E0C4 51px 102px)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 40,
              left: 0,
              right: 0,
              height: 22,
              background:
                "radial-gradient(circle at 25.5px 0, #5E7B55 25px, transparent 26px) 0 0 / 102px 26px repeat-x, radial-gradient(circle at 76.5px 0, #D8E0C4 25px, transparent 26px) 0 0 / 102px 26px repeat-x",
            }}
          />
        </>
      )}
      {theme === "holiday" && (
        <div
          style={{
            position: "absolute",
            inset: 22,
            padding: 12,
            borderRadius: 4,
            background: "repeating-linear-gradient(45deg, #B3341F 0 12px, #FFFDF6 12px 24px)",
          }}
        >
          <div style={{ width: "100%", height: "100%", background: "#FFFDF6" }} />
        </div>
      )}
      {theme === "simple" && (
        <div style={{ position: "absolute", inset: 24, border: "5px double #8AA67B", borderRadius: 18 }} />
      )}
      {theme === "jar" && (
        <div style={{ position: "absolute", inset: 22, border: "3px solid #4A2E1F", borderRadius: 34 }} />
      )}
      {look.decor.sprinkles &&
        pieces.map((s, i) =>
          s.flake ? (
            <div key={i} style={{ position: "absolute", left: s.x, top: s.y, transform: `rotate(${s.r}deg)`, opacity: 0.8 }}>
              <Snowflake size={14 + s.s * 10} color={i % 2 ? "#8AA67B" : "#C9DCE8"} />
            </div>
          ) : (
            <div
              key={i}
              style={{
                position: "absolute",
                left: s.x,
                top: s.y,
                width: 16 * s.s,
                height: 5,
                borderRadius: 3,
                background: s.c,
                transform: `rotate(${s.r}deg)`,
                opacity: 0.85,
              }}
            />
          ),
        )}
    </div>
  );
}

function Stamp({ look, color }: { look: FlyerLook; color: string }) {
  if (look.decor.stamp === "none") return null;
  const [a, b] = STAMPS[look.decor.stamp];
  const turn = -14 + seeded(look.decor.seed + 5)() * 10;
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        top: -6,
        right: -4,
        width: 104,
        height: 104,
        borderRadius: 999,
        border: `4px double ${color}`,
        color,
        background: "rgba(255,253,246,.88)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        transform: `rotate(${turn}deg)`,
        textTransform: "uppercase",
        fontFamily: DISPLAY,
        lineHeight: 1.05,
        textAlign: "center",
        zIndex: 4,
      }}
    >
      <span style={{ fontSize: 12, letterSpacing: 1 }}>{a}</span>
      <span style={{ fontFamily: HAND, fontSize: 30, fontWeight: 700, textTransform: "none", lineHeight: 0.95, whiteSpace: "nowrap" }}>{b}</span>
      <span style={{ fontSize: 14, letterSpacing: 4 }}>★★★</span>
    </div>
  );
}

function QrCode({ size }: { size: number }) {
  const path = useMemo(() => {
    const qr = QRCode.create(FLYER_URL, { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    let d = "";
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (qr.modules.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
      }
    }
    return { d, n };
  }, []);
  const quiet = 2;
  return (
    <svg
      viewBox={`${-quiet} ${-quiet} ${path.n + quiet * 2} ${path.n + quiet * 2}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`QR code for ${FLYER_SITE}`}
      style={{ display: "block", background: "#FFFFFF" }}
    >
      <rect x={-quiet} y={-quiet} width={path.n + quiet * 2} height={path.n + quiet * 2} fill="#FFFFFF" />
      <path d={path.d} fill="#2B1D14" />
    </svg>
  );
}

interface FlyerProps {
  look: FlyerLook;
  cookies: FlyerCookie[];
  contact: FlyerContact;
  note: string;
  ref?: Ref<HTMLDivElement>;
}

export default function Flyer({ look, cookies, contact, note, ref }: FlyerProps) {
  const p = PALETTES[look.theme];
  const root = useRef<HTMLDivElement | null>(null);
  const main = useRef<HTMLDivElement | null>(null);
  const footer = useRef<HTMLElement | null>(null);

  // Shrink the type a little at a time until every card and section fits on the page.
  // The heading and order details shrink first only if they crowd the cookies out.
  useLayoutEffect(() => {
    const el = root.current;
    const body = main.current;
    const foot = footer.current;
    if (!el || !body || !foot) return;
    const over = (n: HTMLElement) => n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1;
    const step = (v: number) => Math.round((v - 0.04) * 100) / 100;
    const fit = () => {
      let outer = 1;
      let inner = 1;
      el.style.setProperty("--kf", "1");
      el.style.setProperty("--k", "1");
      const minBody = (PAGE_H - p.padTop - 52) * 0.56;
      while (outer > 0.6 && (over(foot) || body.clientHeight < minBody)) {
        outer = step(outer);
        el.style.setProperty("--kf", String(outer));
      }
      const crowded = () => over(body) || Array.from(body.querySelectorAll<HTMLElement>("[data-fit]")).some(over);
      while (inner > 0.5 && crowded()) {
        inner = step(inner);
        el.style.setProperty("--k", String(inner));
      }
      let hero = 1;
      el.style.setProperty("--kh", "1");
      const star = body.querySelector<HTMLElement>("[data-fit-hero]");
      while (star && hero > 0.5 && over(star)) {
        hero = step(hero);
        el.style.setProperty("--kh", String(hero));
      }
      el.dataset.fitted = `${outer}/${inner}/${hero}`;
    };
    fit();
    let alive = true;
    document.fonts?.ready.then(() => alive && fit());
    return () => {
      alive = false;
    };
  });

  const setRefs = (node: HTMLDivElement | null) => {
    root.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  const orderText = contact.orderInstructions.trim() || DEFAULT_ORDER_TEXT;
  const pickupText = contact.fulfillmentInfo.trim() || contact.serviceArea.trim() || "Ask Jen about pickup and delivery.";
  const showArea = Boolean(contact.fulfillmentInfo.trim() && contact.serviceArea.trim());
  const hasStamp = look.decor.stamp !== "none";

  return (
    <div
      ref={setRefs}
      data-flyer
      style={{
        position: "relative",
        width: PAGE_W,
        height: PAGE_H,
        overflow: "hidden",
        color: p.ink,
        fontFamily: BODY,
        overflowWrap: "anywhere",
        ["--k" as string]: 1,
        ["--kf" as string]: 1,
        ["--kh" as string]: 1,
        ...p.page,
      }}
    >
      <Decorations look={look} p={p} theme={look.theme} />
      <div
        style={{
          position: "relative",
          zIndex: 1,
          height: "100%",
          display: "flex",
          flexDirection: "column",
          gap: kf(18),
          padding: `${p.padTop}px 52px 52px`,
        }}
      >
        <header style={{ position: "relative", textAlign: "center", padding: hasStamp ? "0 104px" : "0 8px" }}>
          <Stamp look={look} color={p.stamp} />
          <div className={brandFont.className} style={{ fontSize: kf(44), lineHeight: 1.1, color: p.brand }}>
            Jen&apos;s Gourmet Bites
          </div>
          <h1
            style={{
              margin: `${kf(4)} 0 0`,
              color: p.headline,
              fontFamily: p.headlineFont === "hand" ? HAND : DISPLAY,
              fontWeight: p.headlineFont === "hand" ? 700 : 400,
              fontSize: kf(p.headlineFont === "hand" ? 52 : 38),
              lineHeight: 1.08,
              textWrap: "balance",
            }}
          >
            {look.headline || "Fresh from Jen’s kitchen"}
          </h1>
          {note.trim() && (
            <div
              style={{
                display: "inline-block",
                marginTop: kf(10),
                padding: `${kf(4)} ${kf(16)}`,
                background: p.noteBg,
                color: p.noteInk,
                fontFamily: HAND,
                fontWeight: 700,
                fontSize: kf(26),
                lineHeight: 1.15,
                borderRadius: 6,
                transform: "rotate(-1.5deg)",
                boxShadow: "0 3px 6px rgba(40,22,10,.15)",
              }}
            >
              {note.trim()}
            </div>
          )}
        </header>

        <main ref={main} style={{ flex: "1 1 0", minHeight: 0, paddingTop: 12 }}>
          {cookies.length === 0 ? (
            <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: HAND, fontSize: 34 }}>
              Tick a cookie to add it here
            </div>
          ) : look.layout === "hero" ? (
            <HeroLayout cookies={cookies} p={p} look={look} />
          ) : look.layout === "polaroid" ? (
            <PolaroidLayout cookies={cookies} p={p} look={look} />
          ) : (
            <GridLayout cookies={cookies} p={p} look={look} />
          )}
        </main>

        <footer
          ref={footer}
          style={{
            flex: "none",
            display: "grid",
            gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr) auto",
            gap: kf(18),
            alignItems: "start",
            background: p.footerBg,
            color: p.footerInk,
            border: p.footerBorder,
            borderRadius: 14,
            padding: kf(16),
            fontSize: kf(13),
            lineHeight: 1.4,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: DISPLAY, fontSize: kf(19), marginBottom: kf(3) }}>How to order</div>
            <div style={clamp(5)}>{orderText}</div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: DISPLAY, fontSize: kf(19), marginBottom: kf(3) }}>Pickup &amp; delivery</div>
            <div style={clamp(showArea ? 3 : 4)}>{pickupText}</div>
            {showArea && <div style={{ marginTop: kf(3), fontStyle: "italic", ...clamp(1) }}>{contact.serviceArea}</div>}
          </div>
          <div style={{ gridRow: "span 2", display: "flex", flexDirection: "column", alignItems: "center", gap: kf(4) }}>
            <div style={{ padding: 4, background: "#FFFFFF", borderRadius: 8 }}>
              <QrCode size={118} />
            </div>
            <div style={{ fontFamily: HAND, fontWeight: 700, fontSize: kf(22), lineHeight: 1, whiteSpace: "nowrap" }}>Scan to order!</div>
          </div>
          <div
            style={{
              gridColumn: "1 / span 2",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "baseline",
              columnGap: kf(14),
              rowGap: kf(2),
              borderTop: `1.5px dashed currentColor`,
              paddingTop: kf(8),
              fontFamily: DISPLAY,
              fontSize: kf(17),
            }}
          >
            {contact.publicEmail && <span>{contact.publicEmail}</span>}
            <span style={{ fontFamily: HAND, fontWeight: 700, fontSize: kf(26), lineHeight: 1, whiteSpace: "nowrap" }}>{FLYER_SITE}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
