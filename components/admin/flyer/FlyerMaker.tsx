"use client";

/* eslint-disable @next/next/no-img-element -- small cookie thumbnails straight from the photo bucket */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, Cookie, Download, ImageDown, LayoutGrid, Loader2, Share2, Shuffle, Star } from "lucide-react";
import {
  FLYER_MAX_COOKIES,
  HEADLINE_MAX,
  LAYOUTS,
  NOTE_MAX,
  PAGE_H,
  PAGE_W,
  THEMES,
  defaultLook,
  flyerPrice,
  isHolidaySeason,
  lookKey,
  shuffleLook,
  type FlyerLook,
  type LayoutId,
} from "@/lib/flyer";
import Flyer, { FlyerFontSampler, themePageColor, type FlyerContact, type FlyerCookie } from "./Flyer";

export interface FlyerProduct {
  id: string;
  name: string;
  description: string;
  price_cents: number;
  batch_size: number;
  has_pecan_option: boolean;
  available_frozen: boolean;
  available_baked: boolean;
  is_featured: boolean;
  image_url: string | null;
}

interface FlyerMakerProps {
  products: FlyerProduct[];
  contact: FlyerContact;
  /** Month (0-11) from the server, so the first look matches on screen and in print. */
  month: number;
}

type PhotoState = { src: string; crossOrigin: boolean };

const LAYOUT_ICONS: Record<LayoutId, typeof LayoutGrid> = { grid: LayoutGrid, hero: Star, polaroid: Camera };

/** Load a bucket photo with crossOrigin and shrink it so downloads stay quick and include it. */
async function preparePhoto(url: string): Promise<PhotoState> {
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    await img.decode();
    const max = 1000;
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { src: canvas.toDataURL("image/jpeg", 0.9), crossOrigin: false };
  } catch {
    return { src: url, crossOrigin: true };
  }
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Safari, and every browser on iPhone, draws through WebKit.
const isAppleWebKit = () =>
  typeof navigator !== "undefined" && /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium|Android/.test(navigator.userAgent);

export default function FlyerMaker({ products, contact, month }: FlyerMakerProps) {
  const [look, setLook] = useState<FlyerLook>(() => defaultLook(new Date(2000, month, 1)));
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<string[]>(() => products.slice(0, FLYER_MAX_COOKIES).map((p) => p.id));
  const [photos, setPhotos] = useState<Record<string, PhotoState>>({});
  const [busy, setBusy] = useState<"pdf" | "png" | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [shareReady, setShareReady] = useState<File | null>(null);
  const seen = useRef(new Set<string>([lookKey(look)]));
  const flyerNode = useRef<HTMLDivElement | null>(null);
  const previewBox = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.45);
  const fontCss = useRef<string | null>(null);
  const fontSampler = useRef<HTMLDivElement | null>(null);

  // Prepare every photo once, in the background; downloads wait for these.
  const photoJobs = useRef<Promise<unknown>[]>([]);
  useEffect(() => {
    let alive = true;
    photoJobs.current = products
      .filter((p) => p.image_url)
      .map((p) => preparePhoto(p.image_url as string).then((state) => alive && setPhotos((prev) => ({ ...prev, [p.id]: state }))));
    return () => {
      alive = false;
    };
  }, [products]);

  // Fit the full-size page to whatever screen she is on.
  useEffect(() => {
    const box = previewBox.current;
    if (!box) return;
    const update = () => setScale(Math.min(1, box.clientWidth / PAGE_W));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const cookies: FlyerCookie[] = useMemo(
    () =>
      products
        .filter((p) => picked.includes(p.id))
        .map((p) => {
          const ready = photos[p.id];
          return {
            ...p,
            photo: p.image_url ? (ready?.src ?? p.image_url) : null,
            photoCrossOrigin: p.image_url ? (ready?.crossOrigin ?? true) : false,
          };
        }),
    [products, picked, photos],
  );

  const atLimit = picked.length >= FLYER_MAX_COOKIES;

  const toggle = (id: string) => {
    setMessage(null);
    setPicked((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : prev.length >= FLYER_MAX_COOKIES ? prev : [...prev, id]));
  };

  const newLook = () => {
    const next = shuffleLook(look, seen.current, { holiday: isHolidaySeason(new Date(2000, month, 1)) });
    seen.current.add(lookKey(next));
    setLook(next);
    setMessage(null);
  };

  const render = useCallback(
    async (pixelRatio: number) => {
      const node = flyerNode.current;
      if (!node) throw new Error("Flyer is not on screen");
      await Promise.all(photoJobs.current);
      await document.fonts?.ready;
      const { toCanvas, getFontEmbedCSS } = await import("html-to-image");
      if (fontCss.current === null) fontCss.current = await getFontEmbedCSS(fontSampler.current ?? node);
      const options = {
        width: PAGE_W,
        height: PAGE_H,
        pixelRatio,
        fontEmbedCSS: fontCss.current,
        backgroundColor: themePageColor(look.theme),
        style: { transform: "none", margin: "0" },
      };
      // Safari sometimes draws photos blank the first time; a quick warm-up pass fixes it.
      if (isAppleWebKit()) await toCanvas(node, { ...options, pixelRatio: 0.5 });
      return toCanvas(node, options);
    },
    [look.theme],
  );

  const photoWarning = () =>
    Object.values(photos).some((p) => p.crossOrigin)
      ? " One of the cookie photos couldn’t be added, so you may see a blank spot."
      : "";

  const downloadPdf = async () => {
    setBusy("pdf");
    setMessage(null);
    setShareReady(null);
    try {
      const canvas = await render(300 / 96);
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "portrait", unit: "in", format: "letter", compress: true });
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 8.5, 11, undefined, "FAST");
      pdf.setProperties({ title: "Jen's Gourmet Bites flyer" });
      saveFile(pdf.output("blob"), `jens-cookies-flyer-${today()}.pdf`);
      setMessage({ tone: "ok", text: `Your flyer is ready to print. Look for it in your downloads.${photoWarning()}` });
    } catch (error) {
      console.error("Flyer PDF failed", error);
      setMessage({ tone: "error", text: "Sorry, the flyer didn’t save. Please try again." });
    } finally {
      setBusy(null);
    }
  };

  const shareOrSave = async (file: File) => {
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Jen's Gourmet Bites" });
        setMessage({ tone: "ok", text: "All set!" });
        return;
      } catch (error) {
        const name = (error as DOMException)?.name;
        if (name === "AbortError") return;
        if (name === "NotAllowedError") {
          // The phone wants one more tap before it opens the share menu.
          setShareReady(file);
          return;
        }
      }
    }
    saveFile(file, file.name);
    setMessage({ tone: "ok", text: `Picture saved. Look for it in your downloads.${photoWarning()}` });
  };

  const saveImage = async () => {
    setBusy("png");
    setMessage(null);
    setShareReady(null);
    try {
      const page = await render(1400 / PAGE_H);
      const out = document.createElement("canvas");
      out.width = 1080;
      out.height = 1400;
      const ctx = out.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      ctx.drawImage(page, 0, 0, out.width, out.height);
      const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("no image");
      setBusy(null);
      await shareOrSave(new File([blob], `jens-cookies-flyer-${today()}.png`, { type: "image/png" }));
    } catch (error) {
      console.error("Flyer image failed", error);
      setMessage({ tone: "error", text: "Sorry, the picture didn’t save. Please try again." });
    } finally {
      setBusy(null);
    }
  };

  const nothingPicked = cookies.length === 0;
  const chip = "flex min-h-[44px] items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-[3px] focus-visible:ring-primary";

  return (
    <div className="space-y-6">
      <FlyerFontSampler ref={fontSampler} />
      <div>
        <h1 className="text-2xl font-display text-primary">Make a flyer</h1>
        <p className="mt-1 text-gray-600">
          Your cookies and contact details are already filled in. Tap <strong>New look</strong> until you love it, then save it.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        {/* Preview + main actions */}
        <section aria-label="Flyer preview" className="space-y-4 lg:sticky lg:top-24">
          <button type="button" onClick={newLook} className="btn-primary w-full gap-2 py-4 text-lg">
            <Shuffle className="h-6 w-6" aria-hidden="true" />
            New look
          </button>

          <div ref={previewBox} className="mx-auto w-full max-w-[640px]">
            <div
              className="relative overflow-hidden rounded-md shadow-[0_10px_24px_rgba(40,22,10,.3)]"
              style={{ height: PAGE_H * scale, width: PAGE_W * scale }}
            >
              <div style={{ position: "absolute", top: 0, left: 0, transform: `scale(${scale})`, transformOrigin: "top left" }}>
                <Flyer ref={flyerNode} look={look} cookies={cookies} contact={contact} note={note} />
              </div>
            </div>
          </div>

          <div className="mx-auto grid w-full max-w-[640px] grid-cols-2 gap-3">
            <button
              type="button"
              onClick={downloadPdf}
              disabled={busy !== null || nothingPicked}
              className="btn-secondary gap-2 px-3 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy === "pdf" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Download className="h-5 w-5" aria-hidden="true" />}
              {busy === "pdf" ? "Making it…" : "Download PDF"}
            </button>
            <button
              type="button"
              onClick={saveImage}
              disabled={busy !== null || nothingPicked}
              className="btn-secondary gap-2 px-3 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy === "png" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ImageDown className="h-5 w-5" aria-hidden="true" />}
              {busy === "png" ? "Making it…" : "Save image"}
            </button>
          </div>
          <p className="mx-auto max-w-[640px] text-center text-sm text-gray-600">
            The PDF is for printing on regular letter paper. The picture is for texting or Facebook.
          </p>

          {shareReady && (
            <button
              type="button"
              onClick={() => {
                const file = shareReady;
                setShareReady(null);
                void shareOrSave(file);
              }}
              className="btn-primary mx-auto flex w-full max-w-[640px] gap-2"
            >
              <Share2 className="h-5 w-5" aria-hidden="true" /> Your picture is ready. Tap to share
            </button>
          )}
          <div aria-live="polite" className="mx-auto max-w-[640px]">
            {message && (
              <p
                className={`rounded-lg px-4 py-3 text-sm font-semibold ${
                  message.tone === "ok" ? "bg-primary-50 text-primary-800" : "bg-accent-50 text-accent-800"
                }`}
              >
                {message.text}
              </p>
            )}
            {nothingPicked && (
              <p className="rounded-lg bg-accent-50 px-4 py-3 text-sm font-semibold text-accent-800">
                Tick at least one cookie below to make a flyer.
              </p>
            )}
          </div>
        </section>

        {/* Choices */}
        <div className="space-y-6">
          <section className="space-y-4 rounded-xl border border-cat-ink/15 bg-white p-4">
            <h2 className="text-lg font-display text-cat-ink">Words</h2>
            <label className="block">
              <span className="mb-1 block font-semibold">Big words at the top</span>
              <input
                className="input-field"
                value={look.headline}
                maxLength={HEADLINE_MAX}
                onChange={(e) => setLook({ ...look, headline: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold">Special note (optional)</span>
              <input
                className="input-field"
                value={note}
                maxLength={NOTE_MAX}
                placeholder="Order by Dec 15 for Christmas"
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </section>

          <section className="space-y-3 rounded-xl border border-cat-ink/15 bg-white p-4">
            <h2 className="text-lg font-display text-cat-ink">Style</h2>
            <div role="radiogroup" aria-label="Colors and patterns" className="grid grid-cols-2 gap-2">
              {THEMES.map((t) => {
                const on = look.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setLook({ ...look, theme: t.id })}
                    className={`${chip} ${on ? "border-primary bg-primary-50" : "border-cat-ink/15 bg-white"}`}
                  >
                    <span className="flex shrink-0 -space-x-1.5" aria-hidden="true">
                      {t.swatch.map((c) => (
                        <span key={c} className="h-5 w-5 rounded-full border border-cat-ink/25" style={{ background: c }} />
                      ))}
                    </span>
                    <span className="min-w-0 leading-tight">{t.name}</span>
                  </button>
                );
              })}
            </div>
            <div role="radiogroup" aria-label="Layout" className="grid grid-cols-3 gap-2">
              {LAYOUTS.map((l) => {
                const on = look.layout === l.id;
                const Icon = LAYOUT_ICONS[l.id];
                return (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setLook({ ...look, layout: l.id })}
                    className={`${chip} flex-col justify-center px-1 text-center ${on ? "border-primary bg-primary-50" : "border-cat-ink/15 bg-white"}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    <span className="leading-tight">{l.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-3 rounded-xl border border-cat-ink/15 bg-white p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-display text-cat-ink">Cookies on this flyer</h2>
              <span className="text-sm text-gray-600">
                {picked.length} of {products.length}
              </span>
            </div>
            <p className="text-sm text-gray-600">
              Untick a cookie to leave it off this flyer. It stays on your website.
              {products.length > FLYER_MAX_COOKIES && ` A flyer fits up to ${FLYER_MAX_COOKIES} cookies.`}
            </p>
            {products.length === 0 ? (
              <p className="rounded-lg bg-cat-note px-4 py-3">
                You don’t have any cookies showing on your website right now. Turn one on in Products first.
              </p>
            ) : (
              <ul className="divide-y divide-cat-ink/10">
                {products.map((p) => {
                  const on = picked.includes(p.id);
                  const blocked = !on && atLimit;
                  return (
                    <li key={p.id}>
                      <label className={`flex min-h-[60px] cursor-pointer items-center gap-3 py-2 ${blocked ? "cursor-not-allowed opacity-50" : ""}`}>
                        <input
                          type="checkbox"
                          checked={on}
                          disabled={blocked}
                          onChange={() => toggle(p.id)}
                          className="peer sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 peer-focus-visible:ring-[3px] peer-focus-visible:ring-primary ${
                            on ? "border-primary bg-primary text-white" : "border-cat-ink/40 bg-white"
                          }`}
                        >
                          {on && <Check className="h-5 w-5" />}
                        </span>
                        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-cat-note">
                          {p.image_url ? (
                            <img src={p.image_url} alt="" crossOrigin="anonymous" className="h-full w-full object-cover" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-cat-rust">
                              <Cookie className="h-6 w-6" aria-hidden="true" />
                            </span>
                          )}
                        </span>
                        <span className={`min-w-0 flex-1 ${on ? "" : "text-gray-500"}`}>
                          <span className="block font-semibold leading-tight [overflow-wrap:anywhere]">{p.name}</span>
                          <span className="block text-sm">{flyerPrice(p.price_cents, p.batch_size)}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
