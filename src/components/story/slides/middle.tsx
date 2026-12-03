"use client";

import { motion } from "motion/react";
import { formatKr } from "@/lib/normalize/amount";
import { WEEKDAYS_SV } from "@/lib/stats/build";
import { BUCKET_META } from "@/lib/types";
import { useClock, useTr, EASE_EXPO } from "../../motion/clock";
import { CountUp, EmojiRain, Fade, Pop, Rise, WordSlam } from "../../motion/primitives";
import { Headline, Kicker, Roast, SlideShell, Sub, type SlideProps } from "../kit";

export const SIG_META: Record<string, { emoji: string; label: string }> = {
  kaffe: { emoji: "☕", label: "kaffe" },
  systemet: { emoji: "🍷", label: "Systemet-besök" },
  snabbmat: { emoji: "🍔", label: "snabbmat" },
  leverans: { emoji: "🛵", label: "hemleveranser" },
  streaming: { emoji: "📺", label: "streamingdragningar" },
  gaming: { emoji: "🎮", label: "spelköp" },
  klarna: { emoji: "🩷", label: "Klarna-betalningar" },
  kollektivtrafik: { emoji: "🚇", label: "SL-köp" },
  gym: { emoji: "🏋️", label: "gymdragningar" },
  taxi: { emoji: "🚕", label: "taxiresor" },
};

/* 6 ─ Categories */
export function CategorySlide(p: SlideProps) {
  const cats = p.b.stats.categories.slice(0, 5);
  const top = cats[0];
  const nick = (bucket: string) => p.b.copy.categoryNicknames.find((n) => n.bucket === bucket)?.nickname;
  const tr = useTr();
  const R = 70;
  const C = 2 * Math.PI * R;
  const offsets = cats.map((_, i) => cats.slice(0, i).reduce((sum, c) => sum + c.share * C, 0));
  const colors = ["var(--fg)", "var(--accent)", "var(--accent2)", "color-mix(in oklab, var(--fg) 45%, var(--bg))", "color-mix(in oklab, var(--accent) 50%, var(--bg))"];
  return (
    <SlideShell palette="mint">
      {top && <EmojiRain emoji={BUCKET_META[top.bucket].emoji} count={14} delay={2.2} className="opacity-60" />}
      <Kicker>Vart pengarna tog vägen</Kicker>
      <Headline p={p} size="12cqw" />
      <div className="relative z-10 mt-[3cqh] flex items-center gap-[5cqw]">
        <div className="relative w-[42cqw] shrink-0">
          <svg viewBox="0 0 180 180" className="-rotate-90">
            <circle cx="90" cy="90" r={R} fill="none" stroke="var(--line)" strokeWidth="34" />
            {cats.map((c, i) => {
              const len = c.share * C;
              const el = (
                <motion.circle
                  key={c.bucket}
                  cx="90"
                  cy="90"
                  r={R}
                  fill="none"
                  stroke={colors[i]}
                  strokeWidth="34"
                  strokeDashoffset={-offsets[i]}
                  initial={{ strokeDasharray: `0 ${C}` }}
                  animate={{ strokeDasharray: `${Math.max(0, len - 2)} ${C}` }}
                  transition={tr({ duration: 0.7, delay: 0.6 + i * 0.25, ease: EASE_EXPO })}
                />
              );
              return el;
            })}
          </svg>
          {top && (
            <Pop delay={1.9} rotate={0} className="absolute inset-0 grid place-items-center text-[14cqw]">
              {BUCKET_META[top.bucket].emoji}
            </Pop>
          )}
        </div>
        <ul className="flex-1 space-y-[1.2cqh]">
          {cats.slice(0, 4).map((c, i) => (
            <Rise as="li" key={c.bucket} delay={0.8 + i * 0.25} y={12} className="leading-tight">
              <div className="flex items-baseline gap-2">
                <span className="inline-block h-[2.6cqw] w-[2.6cqw] shrink-0 rounded-full border-2 border-fg" style={{ background: colors[i] }} />
                <span className="chunk text-[4.6cqw]">{Math.round(c.share * 100)}%</span>
              </div>
              <div className="text-[max(12px,3.4cqw)] font-bold">{BUCKET_META[c.bucket].label}</div>
              {nick(c.bucket) && <div className="text-[max(11px,3cqw)] italic opacity-80">”{nick(c.bucket)}”</div>}
            </Rise>
          ))}
        </ul>
      </div>
      <Sub p={p} delay={2} className="mt-[3cqh]" />
      <Roast p={p} delay={2.8} rotate={-2} />
    </SlideShell>
  );
}

/* 7 ─ Top 5 merchants */
export function Top5Slide(p: SlideProps) {
  const top = p.b.stats.merchants.topBySpend.slice(0, 5);
  const [first, ...rest] = top;
  const { still } = useClock();
  return (
    <SlideShell palette="tomato">
      <Kicker>Dina topp 5 butiker</Kicker>
      <Headline p={p} size="12cqw" />
      {first && (
        <motion.div
          className="relative z-10 mt-[3cqh] overflow-hidden rounded-[24px] border-[3px] border-fg bg-fg p-[4cqw] text-bg"
          initial={still ? false : { clipPath: "inset(0 100% 0 0 round 24px)" }}
          animate={{ clipPath: "inset(0 0% 0 0 round 24px)" }}
          transition={still ? { duration: 0 } : { duration: 0.8, delay: 0.6, ease: EASE_EXPO }}
        >
          <div className="flex items-start justify-between">
            <span className="display text-[20cqw] leading-[0.8] text-accent2">1</span>
            <span className="label rounded-full bg-accent2 px-3 py-1 text-[max(11px,2.8cqw)] text-fg">{first.count} köp</span>
          </div>
          <WordSlam text={first.name} delay={1} className="display mt-[1cqh] text-[13cqw]" hotClassName="" sound={false} as="div" />
          <div className="chunk mt-[0.5cqh] text-[6cqw]">
            <CountUp value={first.ore} format={(n) => formatKr(n)} delay={1.1} />
          </div>
        </motion.div>
      )}
      <ol className="relative z-10 mt-[2cqh] space-y-[1cqh]">
        {rest.map((m, i) => (
          <motion.li
            key={m.name}
            className="flex items-center gap-[3cqw] rounded-[16px] border-[3px] border-fg bg-bg px-[3cqw] py-[1cqh]"
            initial={still ? false : { x: "110%", rotate: 4 }}
            animate={{ x: 0, rotate: 0 }}
            transition={still ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 24, delay: 1.7 + i * 0.18 }}
          >
            <span className="display w-[7cqw] text-[8cqw] outline-text">{i + 2}</span>
            <span className="chunk flex-1 truncate text-[5cqw]">{m.name}</span>
            <span className="tabular text-[max(12px,3.6cqw)] font-bold">{formatKr(m.ore)}</span>
          </motion.li>
        ))}
      </ol>
      <Roast p={p} delay={2.9} rotate={3} className="!mt-[2.5cqh]" />
    </SlideShell>
  );
}

/* 8 ─ Regular */
export function RegularSlide(p: SlideProps) {
  const { merchants } = p.b.stats;
  const reg = merchants.topByCount[0];
  const weeks = new Set(merchants.regularWeeks);
  const lastWeek = Math.min(53, Math.ceil(p.b.stats.period.days / 7) + 1);
  const tr = useTr();
  if (!reg) return <SlideShell palette="lilac"><Headline p={p} /></SlideShell>;
  return (
    <SlideShell palette="lilac">
      <Kicker>Stamkunden</Kicker>
      <Headline p={p} size="12cqw" />
      <div className="relative z-10 mt-[2cqh] flex items-end gap-[3cqw]">
        <span className="display text-[36cqw] leading-[0.8]">
          <CountUp value={reg.count} duration={1.5} delay={0.6} />
        </span>
        <span className="chunk pb-[1.5cqh] text-[7cqw] leading-none">besök</span>
      </div>
      <Pop delay={1.5} rotate={-4} className="relative z-10 mt-[1.5cqh] self-start">
        <span className="sticker text-[7cqw]">{reg.name}</span>
      </Pop>
      <div className="relative z-10 mt-[3cqh] grid grid-cols-[repeat(13,1fr)] gap-[1cqw]">
        {Array.from({ length: lastWeek }, (_, i) => i + 1).map((w) => (
          <motion.div
            key={w}
            className="aspect-square rounded-[4px] border-2 border-fg"
            initial={{ backgroundColor: "rgba(0,0,0,0)" }}
            animate={{ backgroundColor: weeks.has(w) ? "var(--fg)" : "rgba(0,0,0,0)" }}
            transition={tr({ duration: 0.2, delay: 1.8 + w * 0.025 })}
          />
        ))}
      </div>
      <Fade delay={2.4} className="label relative z-10 mt-[1cqh] text-[max(11px,2.8cqw)]">
        Varje ruta = en vecka. Fylld = du var där.
      </Fade>
      <Sub p={p} delay={2.6} className="mt-[2cqh]" />
      <Roast p={p} delay={3.2} />
    </SlideShell>
  );
}

/* 9 ─ Signature stats */
export function SignatureSlide(p: SlideProps) {
  const sigs = p.b.stats.signature.filter((s) => s.tag !== "streaming" && s.tag !== "kollektivtrafik").slice(0, 4);
  const { still } = useClock();
  return (
    <SlideShell palette="acid">
      <Kicker>Din signaturstil</Kicker>
      <Headline p={p} size="12cqw" />
      <div className="relative z-10 mt-[3cqh] grid grid-cols-2 gap-[3cqw]" style={{ perspective: 900 }}>
        {sigs.map((s, i) => (
          <motion.div
            key={s.tag}
            className="card flex flex-col p-[3.5cqw]"
            initial={still ? false : { rotateY: 100, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            transition={still ? { duration: 0 } : { type: "spring", stiffness: 160, damping: 16, delay: 0.7 + i * 0.22 }}
            style={{ transformStyle: "preserve-3d", rotate: i % 2 ? "2deg" : "-2deg" }}
          >
            <span className="text-[10cqw] leading-none">{SIG_META[s.tag]?.emoji ?? "✨"}</span>
            <span className="display mt-[1cqh] text-[15cqw] leading-[0.85]">
              <CountUp value={s.count} delay={0.9 + i * 0.22} duration={1.2} />
            </span>
            <span className="text-[max(12px,3.4cqw)] font-bold">{SIG_META[s.tag]?.label ?? s.tag}</span>
            <span className="mt-auto pt-[1cqh] text-[max(11px,3cqw)] opacity-75">
              {formatKr(s.ore)} · mest {s.topPlace}
            </span>
          </motion.div>
        ))}
      </div>
      <Sub p={p} delay={2.1} className="mt-[3cqh]" />
      <Roast p={p} delay={2.8} rotate={-3} />
    </SlideShell>
  );
}

/* 10 ─ Calendar heatmap */
export function CalendarSlide(p: SlideProps) {
  const { calendar } = p.b.stats;
  const daily = calendar.daily;
  const firstDow = (new Date(`${daily[0]?.date}T00:00:00Z`).getUTCDay() + 6) % 7;
  const cells: ({ date: string; ore: number; count: number } | null)[] = [...Array(firstDow).fill(null), ...daily];
  const cols = Math.ceil(cells.length / 7);
  const sorted = daily.map((d) => d.ore).filter((x) => x > 0).sort((a, b) => a - b);
  const q = (f: number) => sorted[Math.floor(sorted.length * f)] ?? 0;
  const [q1, q2, q3] = [q(0.25), q(0.55), q(0.85)];
  const level = (ore: number) => (ore <= 0 ? 0 : ore < q1 ? 1 : ore < q2 ? 2 : ore < q3 ? 3 : 4);
  const fills = ["color-mix(in oklab, var(--fg) 8%, transparent)", "color-mix(in oklab, var(--accent) 30%, var(--bg))", "color-mix(in oklab, var(--accent) 55%, var(--bg))", "var(--accent)", "var(--accent2)"];
  const tr = useTr();
  const busiest = calendar.busiestDay?.date;
  const streak = calendar.noSpendStreak;
  return (
    <SlideShell palette="ink">
      <Kicker>Kalendern</Kicker>
      <Headline p={p} size="12cqw" />
      <div className="relative z-10 mt-[3cqh]">
        <div className="grid gap-[0.5cqw]" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: "repeat(7, 1fr)", gridAutoFlow: "column" }}>
          {cells.map((c, i) => {
            const col = Math.floor(i / 7);
            const inStreak = c && streak && c.date >= streak.from && c.date <= streak.to;
            return (
              <motion.div
                key={i}
                className="aspect-square rounded-[2px]"
                style={{
                  background: c ? fills[level(c.ore)] : "transparent",
                  outline: c?.date === busiest ? "2px solid var(--fg)" : inStreak ? "1.5px dashed var(--accent)" : undefined,
                  outlineOffset: 1,
                }}
                initial={{ opacity: 0, scale: 0.2 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={tr({ duration: 0.25, delay: 0.6 + col * 0.03 })}
              />
            );
          })}
        </div>
        <div className="mt-[1cqh] flex items-center justify-end gap-1 text-[max(10px,2.4cqw)]">
          mindre {fills.map((f, i) => <span key={i} className="inline-block h-[2.2cqw] w-[2.2cqw] rounded-[2px]" style={{ background: f }} />)} mer
        </div>
      </div>
      <div className="relative z-10 mt-[2.5cqh] grid grid-cols-7 items-end gap-[1cqw]">
        {calendar.weekdayAvgOre.map((v, i) => {
          const max = Math.max(...calendar.weekdayAvgOre, 1);
          return (
            <div key={i} className="flex flex-col items-center">
              <div className="flex h-[7cqh] w-full items-end">
                <motion.div
                  className="w-full rounded-t-md"
                  style={{ height: `${(v / max) * 100}%`, background: i === calendar.topWeekday ? "var(--accent2)" : "var(--fg)", transformOrigin: "bottom" }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={tr({ duration: 0.6, delay: 2.2 + i * 0.06, ease: EASE_EXPO })}
                />
              </div>
              <span className="mt-1 text-[max(10px,2.6cqw)] font-bold">{WEEKDAYS_SV[i].slice(0, 2)}</span>
            </div>
          );
        })}
      </div>
      {calendar.busiestDay && (
        <Fade delay={2.6} className="relative z-10 mt-[2cqh] text-[max(12px,3.4cqw)]">
          ⬜ Kaosdagen {calendar.busiestDay.date}: <b>{calendar.busiestDay.count} köp</b> ({[...new Set(calendar.busiestDay.merchants)].slice(0, 4).join(", ")})
        </Fade>
      )}
      <Sub p={p} delay={2.9} className="mt-[1.5cqh]" />
      <Roast p={p} delay={3.5} rotate={2} />
    </SlideShell>
  );
}
