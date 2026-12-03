"use client";

import { AnimatePresence, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { firstName, renderText, type WrappedBundle } from "@/lib/bundle";
import { formatKr } from "@/lib/normalize/amount";
import { PALETTES, type Palette } from "@/lib/slides";
import { BUCKET_META } from "@/lib/types";

interface ExploreCard {
  id: string;
  palette: Palette;
  size: "s" | "m" | "l";
  kicker: string;
  body: ReactNode;
}

function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Everything in the registry plus a few list cards, each its own palette. */
export function buildCards(b: WrappedBundle): ExploreCard[] {
  const { stats, copy, refs } = b;
  const pal = (i: number) => PALETTES[i % PALETTES.length];
  const cards: ExploreCard[] = [
    {
      id: "persona",
      palette: "blood",
      size: "l",
      kicker: "Din persona",
      body: (
        <>
          <div className="text-5xl">{copy.persona.emoji}</div>
          <div className="display mt-2 text-4xl">
            <span className="text-accent">{copy.persona.adjective}</span> {copy.persona.noun}
          </div>
          <p className="mt-2 text-sm font-medium">{renderText(copy.persona.tagline, b)}</p>
        </>
      ),
    },
    {
      id: "top5",
      palette: "tomato",
      size: "l",
      kicker: "Topp 5 butiker",
      body: (
        <ol className="space-y-1">
          {stats.merchants.topBySpend.slice(0, 5).map((m, i) => (
            <li key={m.name} className="flex justify-between gap-3 text-sm font-bold">
              <span className="truncate">
                {i + 1}. {m.name}
              </span>
              <span className="tabular whitespace-nowrap">{formatKr(m.ore)}</span>
            </li>
          ))}
        </ol>
      ),
    },
    {
      id: "cats",
      palette: "mint",
      size: "l",
      kicker: "Kategorier",
      body: (
        <ul className="space-y-1.5">
          {stats.categories.slice(0, 6).map((c) => (
            <li key={c.bucket} className="text-sm font-bold">
              <div className="flex justify-between">
                <span>
                  {BUCKET_META[c.bucket].emoji} {BUCKET_META[c.bucket].label}
                </span>
                <span>{Math.round(c.share * 100)} %</span>
              </div>
              <div className="mt-0.5 h-1.5 rounded-full bg-fg/20">
                <div className="h-full rounded-full bg-fg" style={{ width: `${Math.max(3, c.share * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ),
    },
  ];
  if (stats.swish.partners.length)
    cards.push({
      id: "swish",
      palette: "bubblegum",
      size: "m",
      kicker: "Swish-gänget",
      body: (
        <ul className="space-y-1 text-sm font-bold">
          {stats.swish.partners.slice(0, 5).map((p) => (
            <li key={p.alias} className="flex justify-between gap-2">
              <span className="truncate">{firstName(p.name)}</span>
              <span>{p.count}×</span>
            </li>
          ))}
        </ul>
      ),
    });
  if (stats.subscriptions.list.length)
    cards.push({
      id: "subs",
      palette: "cream",
      size: "m",
      kicker: "Prenumerationer",
      body: (
        <ul className="space-y-0.5 font-mono text-xs">
          {stats.subscriptions.list.slice(0, 7).map((s) => (
            <li key={s.name} className="flex justify-between gap-2">
              <span className="truncate">{s.name}</span>
              <span>{formatKr(s.monthlyOre)}</span>
            </li>
          ))}
        </ul>
      ),
    });
  copy.awards.forEach((a, i) =>
    cards.push({
      id: `award-${i}`,
      palette: pal(i + 3),
      size: "m",
      kicker: `${a.emoji} ${a.title}`,
      body: (
        <>
          <div className="display text-4xl">{refs[a.statRef]?.display ?? "?"}</div>
          <p className="mt-1 text-xs font-medium">{renderText(a.line, b)}</p>
        </>
      ),
    }),
  );
  Object.entries(refs).forEach(([key, r], i) => {
    if (/Name$|Date$/.test(key) && typeof r.value === "string" && r.display.length > 18) return;
    cards.push({
      id: `ref-${key}`,
      palette: pal(i),
      size: r.display.length > 7 ? "m" : "s",
      kicker: r.label,
      body: <div className={`display leading-none ${r.display.length > 14 ? "text-[1.9rem]" : "text-[2.6rem]"}`}>{r.display}</div>,
    });
  });
  return cards;
}

const SIZE = { s: [210, 150], m: [260, 190], l: [320, 250] } as const;
const CELL = [380, 315];

export function Explore({ bundle, backHref = "/wrapped" }: { bundle: WrappedBundle; backHref?: string }) {
  const [grid, setGrid] = useState(false);
  const [query, setQuery] = useState("");
  const cards = useMemo(() => buildCards(bundle), [bundle]);
  const shown = cards.filter((c) => !query || (typeof c.kicker === "string" && c.kicker.toLowerCase().includes(query.toLowerCase())));

  const layout = useMemo(() => {
    const rnd = mulberry(26);
    const cols = Math.ceil(Math.sqrt(cards.length * 1.6));
    const rows = Math.ceil(cards.length / cols);
    // Spiral-ish: important cards (first) land near the centre.
    const slots: [number, number][] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) slots.push([c, r]);
    const cx = (cols - 1) / 2;
    const cy = (rows - 1) / 2;
    slots.sort((a, b) => Math.hypot(a[0] - cx, (a[1] - cy) * 1.2) - Math.hypot(b[0] - cx, (b[1] - cy) * 1.2));
    const pos = cards.map((card, i) => {
      const [c, r] = slots[i];
      return {
        x: (c - cx) * CELL[0] + (rnd() - 0.5) * 40 + (r % 2) * 30,
        y: (r - cy) * CELL[1] + (rnd() - 0.5) * 30,
        depth: i < 3 ? 1.08 : 0.78 + rnd() * 0.32,
        rot: (rnd() - 0.5) * 7,
      };
    });
    return { pos, w: cols * CELL[0], h: rows * CELL[1] };
  }, [cards]);

  const x = useMotionValue(0);
  const y = useMotionValue(0);

  return (
    <main data-palette="ink" className="grain relative h-dvh overflow-hidden bg-bg text-fg">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-[2000] flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6">
        <div className="pointer-events-auto flex items-center gap-3">
          <Link href={backHref} className="btn !px-4 !py-2 text-sm">
            ← Tillbaka
          </Link>
          <h1 className="display rounded-xl bg-bg px-2 text-4xl sm:text-5xl">Utforska</h1>
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Sök…" className="w-32 rounded-full border-[3px] border-fg bg-bg px-4 py-2 text-sm font-bold sm:w-48" aria-label="Sök statistik" />
          <button className="btn !px-4 !py-2 text-sm" onClick={() => setGrid((g) => !g)} aria-pressed={grid}>
            {grid ? "CANVAS" : "GRID"}
          </button>
        </div>
      </header>

      <AnimatePresence mode="wait">
        {grid ? (
          <motion.div key="grid" className="h-full overflow-y-auto px-4 pb-10 pt-28 sm:px-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="mx-auto grid max-w-6xl grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
              {shown.map((c, i) => (
                <motion.div key={c.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.02, 0.6) }}>
                  <CardFace card={c} />
                </motion.div>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div key="canvas" className="absolute inset-0 cursor-grab active:cursor-grabbing" initial={{ opacity: 0, scale: 1.1 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
            <motion.div
              className="absolute left-1/2 top-1/2 touch-none"
              style={{ x, y }}
              drag
              dragElastic={0.12}
              dragTransition={{ power: 0.25, timeConstant: 260 }}
              dragConstraints={{ left: -layout.w / 2, right: layout.w / 2, top: -layout.h / 2, bottom: layout.h / 2 }}
            >
              {cards.map((c, i) => (
                <DepthCard key={c.id} card={c} pos={layout.pos[i]} px={x} py={y} dim={!!query && !shown.includes(c)} />
              ))}
            </motion.div>
            <p className="label pointer-events-none absolute bottom-4 left-1/2 z-[2000] -translate-x-1/2 rounded-full bg-fg px-3 py-1 text-bg">Dra för att utforska</p>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function DepthCard({ card, pos, px, py, dim }: { card: ExploreCard; pos: { x: number; y: number; depth: number; rot: number }; px: MotionValue<number>; py: MotionValue<number>; dim: boolean }) {
  // Parallax: deeper cards drift less than the plane, near ones more.
  const k = (pos.depth - 1) * 0.35;
  const ox = useTransform(px, (v) => v * k);
  const oy = useTransform(py, (v) => v * k);
  const [w, h] = SIZE[card.size];
  return (
    <motion.div
      className="absolute"
      style={{ left: pos.x - w / 2, top: pos.y - h / 2, width: w, x: ox, y: oy, zIndex: Math.round(pos.depth * 100) }}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: dim ? 0.12 : 0.55 + (pos.depth - 0.78) * 1.4, scale: pos.depth, rotate: pos.rot }}
      whileHover={{ opacity: 1, scale: pos.depth * 1.08, rotate: 0, zIndex: 999 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
    >
      <CardFace card={card} minH={h} />
    </motion.div>
  );
}

function CardFace({ card, minH }: { card: ExploreCard; minH?: number }) {
  return (
    <div data-palette={card.palette} className="flex h-full flex-col gap-2 rounded-[22px] border-[3px] border-black bg-bg p-4 text-fg shadow-[6px_6px_0_#000] select-none" style={{ minHeight: minH }}>
      <div className="label text-[12px] opacity-80">{card.kicker}</div>
      <div className="flex-1">{card.body}</div>
    </div>
  );
}
