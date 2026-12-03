"use client";

import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, useLayoutEffect } from "react";
import { hit, pop, tick } from "@/lib/sfx/synth";
import { EASE_EXPO, EASE_SETTLE, EASE_SLAM, useClock, useTr } from "./clock";

export interface Segment {
  text: string;
  hot?: boolean;
}

/** Fire side effects (sounds) at fixed offsets after mount. */
export function useSchedule(enabled: boolean, events: { at: number; fn: () => void }[]) {
  const ref = useRef(events);
  useLayoutEffect(() => {
    ref.current = events;
  });
  useEffect(() => {
    if (!enabled) return;
    const ids = ref.current.map((e) => setTimeout(e.fn, e.at));
    return () => ids.forEach(clearTimeout);
  }, [enabled]);
}

/* ───────────────────── WordSlam ─────────────────────
 * Signature move: each word lands from blur + oversize + skew. */
export function WordSlam({
  text,
  segments,
  delay = 0.15,
  stagger = 0.13,
  className = "",
  hotClassName = "text-accent",
  sound = true,
  as: Tag = "h2",
  style,
}: {
  text?: string;
  segments?: Segment[];
  delay?: number;
  stagger?: number;
  className?: string;
  hotClassName?: string;
  sound?: boolean;
  as?: "h1" | "h2" | "h3" | "p" | "div";
  style?: CSSProperties;
}) {
  const { still, playing } = useClock();
  const tr = useTr();
  const words = useMemo(() => {
    const segs = segments ?? [{ text: text ?? "" }];
    // Split on normal spaces only: numbers use U+00A0 so "12 345 kr" stays one unit.
    const raw = segs.flatMap((s) =>
      s.text
        .split(/[ \t\n]+/)
        .filter(Boolean)
        .map((w) => ({ w, hot: s.hot })),
    );
    const merged: { w: string; hot?: boolean }[] = [];
    for (const x of raw) {
      if (merged.length && /^[.,!?:;)»”]+$/.test(x.w)) merged[merged.length - 1].w += x.w;
      else merged.push({ ...x });
    }
    return merged;
  }, [segments, text]);

  useSchedule(
    sound && playing && !still,
    words.map((_, i) => ({ at: (delay + i * stagger) * 1000 + 140, fn: () => hit(i === words.length - 1 ? 1 : 0.55) })),
  );

  return (
    <Tag className={className} style={style} aria-label={words.map((x) => x.w).join(" ")}>
      {words.map((x, i) => (
        <motion.span
          key={`${i}-${x.w}`}
          aria-hidden
          className={`inline-block whitespace-pre ${x.hot ? hotClassName : ""}`}
          initial={still ? false : { opacity: 0, scale: 1.45, skewX: -12, filter: "blur(12px)", y: "0.1em" }}
          animate={{ opacity: 1, scale: 1, skewX: 0, filter: "blur(0px)", y: 0 }}
          transition={tr({ duration: 0.45, delay: delay + i * stagger, ease: EASE_SLAM }, { duration: 0.2, delay: 0 })}
        >
          {x.w}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </Tag>
  );
}

/* ───────────────────── CountUp ───────────────────── */
export function CountUp({
  value,
  format = (n) => Math.round(n).toLocaleString("sv-SE"),
  duration = 1.6,
  delay = 0.3,
  className = "",
  sound = true,
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
  sound?: boolean;
}) {
  const { still, playing } = useClock();
  const mv = useMotionValue(still ? value : 0);
  const [display, setDisplay] = useState(() => format(still ? value : 0));
  useMotionValueEvent(mv, "change", (v) => {
    setDisplay(format(v));
    if (sound && playing) tick(0.8 + Math.min(1, Math.abs(v) / Math.max(1, Math.abs(value))) * 0.8);
  });
  useEffect(() => {
    if (still) {
      mv.jump(value);
      return;
    }
    const c = animate(mv, value, { duration, delay, ease: EASE_EXPO });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, still]);
  return <span className={`tabular ${className}`}>{still ? format(value) : display}</span>;
}

/* ───────────────────── Rise / Cascade ───────────────────── */
export function Rise({
  children,
  delay = 0.6,
  y = 24,
  className = "",
  style,
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  style?: CSSProperties;
  as?: "div" | "li" | "span" | "p";
}) {
  const { still } = useClock();
  const tr = useTr();
  const C = motion[as];
  return (
    <C
      className={className}
      style={style}
      initial={still ? false : { opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={tr({ duration: 0.8, delay, ease: EASE_SETTLE })}
    >
      {children}
    </C>
  );
}

export function Fade({ children, delay = 1, className = "", style }: { children: ReactNode; delay?: number; className?: string; style?: CSSProperties }) {
  const { still } = useClock();
  const tr = useTr();
  return (
    <motion.div className={className} style={style} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={tr({ duration: 0.7, delay })}>
      {children}
    </motion.div>
  );
}

/* ───────────────────── Pop (stickers, stamps) ───────────────────── */
export function Pop({
  children,
  delay = 1,
  rotate = -6,
  className = "",
  style,
  from = 0,
  sound = true,
}: {
  children: ReactNode;
  delay?: number;
  rotate?: number;
  className?: string;
  style?: CSSProperties;
  from?: number;
  sound?: boolean;
}) {
  const { still, playing } = useClock();
  const tr = useTr();
  useSchedule(sound && playing && !still, [{ at: delay * 1000 + 60, fn: pop }]);
  return (
    <motion.div
      className={className}
      style={style}
      initial={still ? false : { opacity: 0, scale: from, rotate: rotate - 25 }}
      animate={{ opacity: 1, scale: 1, rotate }}
      transition={tr({ type: "spring", stiffness: 420, damping: 16, delay })}
    >
      {children}
    </motion.div>
  );
}

/** Rubber stamp: comes down huge and slams flat. */
export function Stamp({ children, delay = 1, rotate = -12, className = "" }: { children: ReactNode; delay?: number; rotate?: number; className?: string }) {
  const { still, playing } = useClock();
  const tr = useTr();
  useSchedule(playing && !still, [{ at: (delay + 0.3) * 1000, fn: () => hit(1.2) }]);
  return (
    <motion.div
      className={className}
      initial={still ? false : { opacity: 0, scale: 3.2, rotate: rotate + 10 }}
      animate={{ opacity: 1, scale: 1, rotate }}
      transition={tr({ duration: 0.32, delay, ease: [0.5, 0, 0.75, 0] })}
    >
      {children}
    </motion.div>
  );
}

/* ───────────────────── Blob ─────────────────────
 * Closed cubic path through N jittered points; same N for every frame so
 * Motion can interpolate the `d` attribute. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function blobPath(seed: number, points = 7, jitter = 0.28, r = 100): string {
  const rand = rng(seed);
  const pts: [number, number][] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const rr = r * (1 - jitter + rand() * jitter * 2);
    pts.push([r + Math.cos(a) * rr, r + Math.sin(a) * rr]);
  }
  // Catmull-Rom to cubic Bézier
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < points; i++) {
    const p0 = pts[(i - 1 + points) % points];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % points];
    const p3 = pts[(i + 2) % points];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return `${d} Z`;
}

export function Blob({
  seed = 1,
  color = "var(--accent)",
  className = "",
  style,
  speed = 8,
  delay = 0,
}: {
  seed?: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
  speed?: number;
  delay?: number;
}) {
  const { reduced, still } = useClock();
  const frames = useMemo(() => [0, 1, 2, 3].map((k) => blobPath(seed * 31 + k * 7)), [seed]);
  return (
    <motion.svg
      viewBox="0 0 200 200"
      className={`pointer-events-none absolute ${className}`}
      style={style}
      aria-hidden
      initial={still ? false : { scale: 0, rotate: -40 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={still ? { duration: 0 } : { duration: 1.1, delay, ease: EASE_EXPO }}
    >
      <motion.path
        fill={color}
        d={frames[0]}
        animate={reduced ? undefined : { d: [...frames, frames[0]] }}
        transition={{ duration: speed, repeat: Infinity, ease: "easeInOut" }}
      />
    </motion.svg>
  );
}

/* ───────────────────── Marquee ───────────────────── */
export function Marquee({
  items,
  speed = 40,
  dir = "left",
  className = "",
  itemClassName = "",
  separator = "✺",
}: {
  items: string[];
  speed?: number;
  dir?: "left" | "right";
  className?: string;
  itemClassName?: string;
  separator?: string;
}) {
  const doubled = [...items, ...items];
  return (
    <div className={`overflow-hidden whitespace-nowrap ${className}`} aria-hidden>
      <div className="marquee-track" data-dir={dir} style={{ ["--marquee-speed" as string]: `${speed}s` }}>
        {doubled.map((it, i) => (
          <span key={i} className={`mx-4 inline-flex items-center gap-8 ${itemClassName}`}>
            {it}
            <span className="opacity-60">{separator}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────── Scramble ───────────────────── */
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ0123456789#%&*";
export function Scramble({ text, delay = 0.3, duration = 1.1, className = "" }: { text: string; delay?: number; duration?: number; className?: string }) {
  const { still, playing } = useClock();
  const [out, setOut] = useState(still ? text : "");
  useEffect(() => {
    if (still) return;
    let raf = 0;
    const start = performance.now() + delay * 1000;
    const loop = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / (duration * 1000)));
      if (now >= start) {
        const reveal = Math.floor(p * text.length);
        let s = text.slice(0, reveal);
        for (let i = reveal; i < text.length; i++) s += text[i] === " " ? " " : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        setOut(s);
        if (playing && p < 1) tick(1.4);
      }
      if (p < 1) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [text, still, delay, duration, playing]);
  return (
    <span className={className} aria-label={text}>
      {still ? text : out}
    </span>
  );
}

/* ───────────────────── EmojiRain ───────────────────── */
export function EmojiRain({ emoji, count = 18, delay = 0.8, className = "" }: { emoji: string | string[]; count?: number; delay?: number; className?: string }) {
  const { reduced, still } = useClock();
  const drops = useMemo(() => {
    const r = rng(count * 13 + (Array.isArray(emoji) ? emoji.length : emoji.length));
    const list = Array.isArray(emoji) ? emoji : [emoji];
    return Array.from({ length: count }, (_, i) => ({
      e: list[i % list.length],
      x: r() * 100,
      d: delay + r() * 2.4,
      s: 0.7 + r() * 1.3,
      dur: 2.6 + r() * 2.4,
      rot: (r() - 0.5) * 120,
    }));
  }, [emoji, count, delay]);
  if (reduced || still) return null;
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      {drops.map((d, i) => (
        <motion.span
          key={i}
          className="absolute top-0 text-4xl"
          style={{ left: `${d.x}%`, fontSize: `${d.s * 2.2}rem` }}
          initial={{ y: "-15%", opacity: 0, rotate: 0 }}
          animate={{ y: "115cqh", opacity: [0, 1, 1, 0], rotate: d.rot }}
          transition={{ duration: d.dur, delay: d.d, repeat: Infinity, repeatDelay: 0.4, ease: "easeIn" }}
        >
          {d.e}
        </motion.span>
      ))}
    </div>
  );
}

/* ───────────────────── Bars that grow ───────────────────── */
export function GrowBar({
  pct,
  delay = 0.5,
  className = "",
  style,
  axis = "y",
}: {
  pct: number;
  delay?: number;
  className?: string;
  style?: CSSProperties;
  axis?: "x" | "y";
}) {
  const { still } = useClock();
  const tr = useTr();
  const prop = axis === "y" ? "scaleY" : "scaleX";
  return (
    <motion.div
      className={className}
      style={{ ...style, transformOrigin: axis === "y" ? "bottom" : "left", [axis === "y" ? "height" : "width"]: `${Math.max(1.5, pct)}%` }}
      initial={still ? false : { [prop]: 0 }}
      animate={{ [prop]: 1 }}
      transition={tr({ duration: 0.9, delay, ease: EASE_EXPO })}
    />
  );
}

/* ───────────────────── Draw an SVG path ───────────────────── */
export function DrawPath({ d, delay = 0.5, duration = 1.6, className = "", strokeWidth = 4 }: { d: string; delay?: number; duration?: number; className?: string; strokeWidth?: number }) {
  const { still } = useClock();
  const tr = useTr();
  return (
    <motion.path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      initial={still ? false : { pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={tr({ duration, delay, ease: "easeInOut" })}
    />
  );
}

/** Rotating shine for big numbers: a gradient sweep, purely decorative. */
export function useLoopProgress(seconds: number) {
  const mv = useMotionValue(0);
  useEffect(() => {
    const c = animate(mv, 1, { duration: seconds, repeat: Infinity, ease: "linear" });
    return () => c.stop();
  }, [mv, seconds]);
  return useTransform(mv, (v) => `${v * 360}deg`);
}

export function useOnce(fn: () => void, delayMs: number, enabled = true) {
  const ref = useRef(false);
  useEffect(() => {
    if (!enabled || ref.current) return;
    const t = setTimeout(() => {
      ref.current = true;
      fn();
    }, delayMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, delayMs]);
}
