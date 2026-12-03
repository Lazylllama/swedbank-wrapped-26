"use client";

import type { CSSProperties, ReactNode } from "react";
import type { SlideCopy } from "@/lib/ai/schemas";
import { renderSegments, renderText, type WrappedBundle } from "@/lib/bundle";
import type { Palette, SlideId } from "@/lib/slides";
import { Pop, Rise, WordSlam, type Segment } from "../motion/primitives";

export interface SlideProps {
  b: WrappedBundle;
  id: SlideId;
  copy: SlideCopy;
  /** token → segments */
  seg: (text: string) => Segment[];
  /** token → plain string */
  txt: (text: string) => string;
}

export function makeSlideProps(b: WrappedBundle, id: SlideId): SlideProps {
  const copy = (b.copy.slides as Record<string, SlideCopy>)[id] ?? { headline: "", sub: "", roast: "" };
  return {
    b,
    id,
    copy,
    seg: (t) => renderSegments(t, b),
    txt: (t) => renderText(t, b),
  };
}

export function SlideShell({
  palette,
  children,
  className = "",
  style,
}: {
  palette: Palette;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div data-palette={palette} className={`grain relative flex h-full w-full flex-col overflow-hidden px-[6cqw] pb-[7cqh] pt-[11cqh] ${className}`} style={style}>
      {children}
    </div>
  );
}

export function Kicker({ children, delay = 0.05, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <Rise delay={delay} y={10} className={`label mb-[2cqh] text-[max(12px,3.2cqw)] ${className}`}>
      {children}
    </Rise>
  );
}

/**
 * Shrink display type so the longest word fits on one line. Anton caps
 * average ~0.5em wide; `avail` is the usable width in cqw.
 */
export function fitSize(text: string, maxCqw: number, avail = 88): string {
  const longest = Math.max(1, ...text.split(/[ \t\n]+/).map((w) => [...w].length));
  return `${Math.min(maxCqw, avail / (longest * 0.5)).toFixed(2)}cqw`;
}

export function Headline({ p, text, className = "", size = "13cqw", delay = 0.15 }: { p: SlideProps; text?: string; className?: string; size?: string; delay?: number }) {
  const segments = p.seg(text ?? p.copy.headline);
  const max = parseFloat(size) || 13;
  return (
    <WordSlam
      segments={segments}
      delay={delay}
      className={`display relative z-10 ${className}`}
      style={{ fontSize: size.endsWith("cqw") ? fitSize(segments.map((x) => x.text).join(""), max) : size }}
    />
  );
}

export function Sub({ p, text, delay = 0.9, className = "" }: { p: SlideProps; text?: string; delay?: number; className?: string }) {
  const segs = p.seg(text ?? p.copy.sub);
  return (
    <Rise delay={delay} className={`relative z-10 text-[max(15px,4.4cqw)] font-medium leading-snug ${className}`}>
      {segs.map((s, i) =>
        s.hot ? (
          <strong key={i} className="font-bold underline decoration-[3px] underline-offset-4" style={{ textDecorationColor: "var(--accent2)" }}>
            {s.text}
          </strong>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </Rise>
  );
}

export function Roast({ p, text, delay = 1.8, rotate = -3, className = "" }: { p: SlideProps; text?: string; delay?: number; rotate?: number; className?: string }) {
  const t = p.txt(text ?? p.copy.roast);
  if (!t) return null;
  return (
    <Pop delay={delay} rotate={rotate} className={`relative z-20 mt-auto self-start ${className}`}>
      <span className="sticker block max-w-[82cqw] text-[max(14px,4cqw)] leading-tight">{t}</span>
    </Pop>
  );
}

export function Big({ children, className = "", size = "24cqw" }: { children: ReactNode; className?: string; size?: string }) {
  return (
    <div className={`display relative z-10 ${className}`} style={{ fontSize: size }}>
      {children}
    </div>
  );
}
