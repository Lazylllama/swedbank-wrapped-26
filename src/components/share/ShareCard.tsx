"use client";

import { forwardRef, useEffect, useRef, useState, type ReactNode } from "react";
import { blobPath } from "../motion/primitives";
import type { WrappedBundle } from "@/lib/bundle";
import { BUCKET_META } from "@/lib/types";

export type ShareFormat = "story" | "square";
export const SHARE_SIZE: Record<ShareFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  square: { w: 1080, h: 1080 },
};

function pickStats(b: WrappedBundle) {
  const r = b.refs;
  const s = b.stats;
  const out: { label: string; value: string }[] = [{ label: "Spenderat", value: r.spent?.display ?? "" }];
  if (r.top1Name) out.push({ label: "Topp-butik", value: String(r.top1Name.value) });
  if (s.signature[0]) out.push({ label: `${s.signature[0].tag === "kaffe" ? "Kaffe" : s.signature[0].tag}`, value: `${s.signature[0].count} st` });
  if (s.categories[0]) out.push({ label: "Topp-kategori", value: `${BUCKET_META[s.categories[0].bucket].emoji} ${Math.round(s.categories[0].share * 100)} %` });
  if (r.swishSent) out.push({ label: "Swishar ut", value: r.swishSent.display });
  if (r.subsYearly) out.push({ label: "Prenumerationer/år", value: r.subsYearly.display });
  return out.slice(0, 6);
}

/**
 * Fixed-pixel card for export. No account numbers, balances or Swish names:
 * this is the thing people post.
 */
export const ShareCard = forwardRef<HTMLDivElement, { b: WrappedBundle; format?: ShareFormat }>(function ShareCard({ b, format = "story" }, ref) {
  const { w, h } = SHARE_SIZE[format];
  const story = format === "story";
  const stats = pickStats(b).slice(0, story ? 6 : 4);
  const { persona } = b.copy;
  return (
    <div
      ref={ref}
      data-palette="ink"
      className="relative overflow-hidden"
      style={{ width: w, height: h, padding: story ? "120px 84px 96px" : "72px 72px", fontFamily: "var(--font-grotesk)" }}
    >
      <svg viewBox="0 0 200 200" className="absolute" style={{ width: 900, left: -320, top: -260 }} aria-hidden>
        <path d={blobPath(101)} fill="#ff7ac6" />
      </svg>
      <svg viewBox="0 0 200 200" className="absolute" style={{ width: 760, right: -300, top: story ? 820 : 420 }} aria-hidden>
        <path d={blobPath(202)} fill="#c6ff00" />
      </svg>
      <svg viewBox="0 0 200 200" className="absolute" style={{ width: 300, right: 120, top: 140 }} aria-hidden>
        <path d={blobPath(303)} fill="#2747ff" />
      </svg>
      <div className="relative flex h-full flex-col">
        <div className="label" style={{ fontSize: 30, letterSpacing: "0.2em" }}>
          Mitt bankår · 2026
        </div>
        <div className="display" style={{ fontSize: story ? 150 : 118, marginTop: 30 }}>
          <span style={{ color: "#c6ff00" }}>{persona.adjective}</span>
          <br />
          {persona.noun}
        </div>
        <div style={{ fontSize: story ? 170 : 110, lineHeight: 1, marginTop: 24 }}>{persona.emoji}</div>
        {story && <div style={{ fontSize: 40, fontWeight: 500, lineHeight: 1.25, marginTop: 28, maxWidth: 860 }}>{persona.tagline}</div>}
        <div
          className="grid"
          style={{ gridTemplateColumns: "1fr 1fr", gap: 22, marginTop: "auto" }}
        >
          {stats.map((s, i) => (
            <div
              key={s.label}
              style={{
                border: "5px solid #f6f0ff",
                borderRadius: 34,
                padding: "26px 30px",
                background: i === 0 ? "#c6ff00" : "#0e0b1a",
                color: i === 0 ? "#0e0b1a" : "#f6f0ff",
                transform: `rotate(${i % 2 ? 1.2 : -1.2}deg)`,
              }}
            >
              <div className="label" style={{ fontSize: 24 }}>
                {s.label}
              </div>
              <div className="display" style={{ fontSize: story ? 76 : 64, marginTop: 8 }}>
                {s.value}
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between" style={{ marginTop: 40, fontSize: 26, opacity: 0.75 }}>
          <span className="chunk">Wrapped 26</span>
          <span>inofficiell · gjord lokalt</span>
        </div>
      </div>
    </div>
  );
});

/** Renders a fixed-size child scaled to fit the parent's width. */
export function Scaled({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.25);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={box} className="relative w-full overflow-hidden" style={{ aspectRatio: `${width} / ${height}` }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width, height, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}

export async function exportShareCard(node: HTMLElement, filename: string) {
  const { toPng } = await import("html-to-image");
  const url = await toPng(node, { pixelRatio: 1, cacheBust: true });
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
}
