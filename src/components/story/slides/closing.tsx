"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { firstName } from "@/lib/bundle";
import { formatKr } from "@/lib/normalize/amount";
import { haptic, shimmer } from "@/lib/sfx/synth";
import { useClock, EASE_EXPO } from "../../motion/clock";
import { Blob, CountUp, EmojiRain, Fade, Pop, Rise, Scramble, Stamp, WordSlam, useSchedule } from "../../motion/primitives";
import { Scaled, ShareCard } from "../../share/ShareCard";
import { useStoryActions } from "../actions";
import { Headline, Kicker, Roast, SlideShell, Sub, fitSize, type SlideProps } from "../kit";

/* 11 ─ Swish */
export function SwishSlide(p: SlideProps) {
  const { swish } = p.b.stats;
  const partners = swish.partners.slice(0, 7);
  const maxCount = Math.max(...partners.map((x) => x.count), 1);
  const { reduced, still } = useClock();
  return (
    <SlideShell palette="bubblegum">
      <Kicker>Swish-livet</Kicker>
      <Headline p={p} size="12cqw" />
      <div className="relative z-10 mx-auto mt-[2cqh] aspect-square w-[78cqw]">
        <motion.div
          className="absolute inset-0"
          style={{ animation: reduced ? undefined : "orbit 46s linear infinite" }}
          initial={still ? false : { scale: 0.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={still ? { duration: 0 } : { duration: 1, delay: 0.5, ease: EASE_EXPO }}
        >
          <div className="absolute inset-[14%] rounded-full border-[3px] border-dashed border-fg opacity-40" />
          {partners.map((pt, i) => {
            const a = (i / partners.length) * Math.PI * 2 - Math.PI / 2;
            const size = 15 + (pt.count / maxCount) * 13;
            return (
              <div
                key={pt.alias}
                className="absolute"
                style={{ left: `${50 + Math.cos(a) * 36}%`, top: `${50 + Math.sin(a) * 36}%`, transform: "translate(-50%,-50%)" }}
              >
                <div
                  className="grid place-items-center rounded-full border-[3px] border-fg text-center font-bold leading-tight"
                  style={{
                    width: `${size}cqw`,
                    height: `${size}cqw`,
                    background: i === 0 ? "var(--accent)" : "var(--bg)",
                    fontSize: `max(10px, ${size / 6.5}cqw)`,
                    animation: reduced ? undefined : "counter-orbit 46s linear infinite",
                  }}
                >
                  <span>
                    {firstName(pt.name).split(" ")[0]}
                    <br />
                    <span className="opacity-70">{pt.count}×</span>
                  </span>
                </div>
              </div>
            );
          })}
        </motion.div>
        <Pop delay={0.9} rotate={0} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="display grid h-[22cqw] w-[22cqw] place-items-center rounded-full border-[3px] border-fg bg-fg text-[9cqw] text-bg">DU</div>
        </Pop>
      </div>
      <div className="relative z-10 mt-[1cqh] grid grid-cols-2 gap-[3cqw]">
        <Rise delay={1.6} className="card p-[3cqw]">
          <div className="label text-[max(11px,2.8cqw)]">Ut</div>
          <div className="chunk text-[6cqw]">{swish.sentCount} st</div>
          <div className="text-[max(11px,3cqw)]">{formatKr(swish.sentOre)}</div>
        </Rise>
        <Rise delay={1.8} className="card p-[3cqw]">
          <div className="label text-[max(11px,2.8cqw)]">In</div>
          <div className="chunk text-[6cqw]">{swish.receivedCount} st</div>
          <div className="text-[max(11px,3cqw)]">{formatKr(swish.receivedOre)}</div>
        </Rise>
      </div>
      {swish.emojiTop.length > 0 && (
        <Fade delay={2.3} className="relative z-10 mt-[1.5cqh] flex flex-wrap items-center gap-[2cqw] text-[6cqw]">
          {swish.emojiTop.slice(0, 6).map((e) => (
            <span key={e.emoji} className="flex items-baseline">
              {e.emoji}
              <span className="text-[max(10px,2.8cqw)] font-bold">×{e.count}</span>
            </span>
          ))}
        </Fade>
      )}
      <Sub p={p} delay={2.5} className="mt-[1cqh]" />
      <Roast p={p} delay={3.1} rotate={2} className="!mt-[1.5cqh]" />
    </SlideShell>
  );
}

/* 12 ─ Subscriptions receipt */
export function SubsSlide(p: SlideProps) {
  const { subscriptions } = p.b.stats;
  const sus = p.b.copy.suspiciousSub;
  const { still } = useClock();
  const rows = subscriptions.list.slice(0, 7);
  return (
    <SlideShell palette="cream">
      <Kicker>Prenumerationerna</Kicker>
      <Headline p={p} size="11cqw" />
      <motion.div
        className="relative z-10 mx-auto mt-[3cqh] w-[86cqw] bg-white px-[5cqw] pb-[5cqh] pt-[3cqh] font-mono text-[#1a1410] shadow-[8px_8px_0_#1a1410]"
        style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 12px),95% 100%,90% calc(100% - 12px),85% 100%,80% calc(100% - 12px),75% 100%,70% calc(100% - 12px),65% 100%,60% calc(100% - 12px),55% 100%,50% calc(100% - 12px),45% 100%,40% calc(100% - 12px),35% 100%,30% calc(100% - 12px),25% 100%,20% calc(100% - 12px),15% 100%,10% calc(100% - 12px),5% 100%,0 calc(100% - 12px))" }}
        initial={still ? false : { y: "-30%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={still ? { duration: 0 } : { duration: 1.2, delay: 0.5, ease: EASE_EXPO }}
      >
        <div className="text-center text-[max(11px,3cqw)] font-bold tracking-widest">*** KVITTO 2026 ***</div>
        <div className="my-[1cqh] border-t-2 border-dashed border-[#1a1410]" />
        {rows.map((s, i) => (
          <Rise key={s.name} delay={1 + i * 0.22} y={6} className="relative flex justify-between gap-2 py-[0.4cqh] text-[max(12px,3.4cqw)]">
            <span className="truncate">{s.name}</span>
            <span className="tabular whitespace-nowrap">{formatKr(s.monthlyOre)}/mån</span>
            {sus && s.name === sus && (
              <Stamp delay={1.2 + rows.length * 0.22} rotate={-14} className="absolute right-[22cqw] top-1/2 -translate-y-1/2">
                <span className="display block rounded-md border-[3px] border-[#e01b24] bg-white/70 px-2 pt-1 text-[6cqw] text-[#e01b24]">GLÖMD?</span>
              </Stamp>
            )}
          </Rise>
        ))}
        <div className="my-[1cqh] border-t-2 border-dashed border-[#1a1410]" />
        <Rise delay={1.2 + rows.length * 0.22} y={6} className="flex justify-between text-[max(13px,4cqw)] font-bold">
          <span>PER ÅR</span>
          <span className="tabular">{formatKr(subscriptions.totalYearlyOre)}</span>
        </Rise>
      </motion.div>
      <Sub p={p} delay={2.8} className="mt-[3cqh]" />
      <Roast p={p} delay={3.4} rotate={-3} />
    </SlideShell>
  );
}

/* 13 ─ Records as trading cards */
export function RecordsSlide(p: SlideProps) {
  const { records, calendar } = p.b.stats;
  const { still } = useClock();
  const cards = [
    records.biggest && { label: "Största köpet", value: formatKr(records.biggest.ore), sub: `${records.biggest.name} · ${records.biggest.date}`, emoji: "💸" },
    records.smallest && { label: "Minsta köpet", value: formatKr(records.smallest.ore), sub: `${records.smallest.name} · ${records.smallest.date}`, emoji: "🪙" },
    calendar.busiestDay && { label: "Flest köp på en dag", value: `${calendar.busiestDay.count} st`, sub: calendar.busiestDay.date, emoji: "🌪️" },
  ].filter(Boolean) as { label: string; value: string; sub: string; emoji: string }[];
  return (
    <SlideShell palette="cobalt">
      <Kicker>Rekordboken</Kicker>
      <Headline p={p} size="12cqw" />
      <div className="relative z-10 mt-[4cqh] flex flex-1 items-start justify-center">
        {cards.map((c, i) => {
          const rot = (i - 1) * 9;
          return (
            <motion.div
              key={c.label}
              className="card absolute flex h-[42cqh] w-[52cqw] flex-col p-[4cqw]"
              style={{ background: i === 1 ? "var(--accent)" : "var(--bg)", color: "var(--fg)", borderColor: "var(--fg)", zIndex: i === 1 ? 3 : 1 }}
              initial={still ? false : { y: "120%", rotate: 0, x: 0 }}
              animate={{ y: i === 1 ? "-2%" : "6%", rotate: rot, x: `${(i - 1) * 30}%` }}
              transition={still ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 17, delay: 0.7 + i * 0.3 }}
            >
              <span className="text-[12cqw] leading-none">{c.emoji}</span>
              <span className="label mt-auto text-[max(11px,2.8cqw)]" style={{ color: i === 1 ? "#1b0b3a" : undefined }}>
                {c.label}
              </span>
              <span className="display text-[11cqw]" style={{ color: i === 1 ? "#1b0b3a" : undefined }}>
                {c.value}
              </span>
              <span className="text-[max(11px,2.9cqw)] font-medium" style={{ color: i === 1 ? "#1b0b3a" : undefined }}>
                {c.sub}
              </span>
            </motion.div>
          );
        })}
      </div>
      <Sub p={p} delay={2.2} className="mt-[2cqh]" />
      <Roast p={p} delay={2.9} rotate={3} />
    </SlideShell>
  );
}

/* 14 ─ Persona reveal (two parts, like Flashback) */
export function PersonaSlide(p: SlideProps) {
  const { persona, flex, grind } = p.b.copy;
  const { still, playing } = useClock();
  const [revealed, setRevealed] = useState(false);
  const phase: "reveal" | "card" = still || revealed ? "card" : "reveal";
  useEffect(() => {
    if (still) return;
    const t = setTimeout(() => setRevealed(true), 3000);
    return () => clearTimeout(t);
  }, [still]);
  useSchedule(playing && !still, [
    { at: 1250, fn: () => { shimmer(); haptic([20, 40, 20]); } },
  ]);
  const flexRef = p.b.refs[flex.statRef];
  const grindRef = p.b.refs[grind.statRef];

  return (
    <SlideShell palette="blood" className="!pt-[10cqh]">
      <AnimatePresence>
        {phase === "reveal" && (
          <motion.div
            key="black"
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black px-[6cqw] text-center text-white"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Fade delay={0.1} className="label mb-[3cqh] text-[max(12px,3.2cqw)] text-white/70">
              Ditt bankår säger att du är
            </Fade>
            <WordSlam text={persona.adjective} delay={0.6} className="display text-[#ffd23f]" style={{ fontSize: fitSize(`${persona.adjective} ${persona.noun}`, 15) }} as="div" />
            <WordSlam text={persona.noun} delay={1.1} className="display" style={{ fontSize: fitSize(`${persona.adjective} ${persona.noun}`, 15) }} as="div" />
            <Pop delay={1.7} rotate={0} className="mt-[3cqh] text-[18cqw]">
              {persona.emoji}
            </Pop>
          </motion.div>
        )}
      </AnimatePresence>
      {phase === "card" && (
        <>
          <Blob seed={41} color="var(--accent2)" className="-right-[30cqw] -top-[10cqh] w-[80cqw] opacity-60" />
          <EmojiRain emoji={persona.emoji} count={10} delay={0.4} className="opacity-50" />
          <motion.div layout className="relative z-10" initial={still ? false : { y: "30cqh", scale: 1.15 }} animate={{ y: 0, scale: 1 }} transition={still ? { duration: 0 } : { duration: 0.8, ease: EASE_EXPO }}>
            <div className="label mb-[1.5cqh] text-[max(12px,3.2cqw)] opacity-80">Din persona 2026</div>
            <div className="display leading-[0.94]" style={{ fontSize: fitSize(`${persona.adjective} ${persona.noun}`, 13) }}>
              <span className="text-accent">{persona.adjective}</span>
              <br />
              {persona.noun}
            </div>
          </motion.div>
          <Rise delay={0.6} className="relative z-10 mt-[2cqh] flex items-center gap-[3cqw]">
            <span className="text-[16cqw] leading-none" style={{ animation: "float 3s ease-in-out infinite" }}>
              {persona.emoji}
            </span>
            <span className="text-[max(14px,4.2cqw)] font-medium leading-snug">{p.txt(persona.tagline)}</span>
          </Rise>
          <ul className="relative z-10 mt-[2cqh] space-y-[0.8cqh]">
            {persona.why.slice(0, 3).map((w, i) => (
              <Rise as="li" key={i} delay={1 + i * 0.2} y={10} className="flex gap-2 text-[max(13px,3.6cqw)]">
                <span className="text-accent">✦</span>
                <span>
                  {p.seg(w).map((s, j) => (s.hot ? <b key={j}>{s.text}</b> : <span key={j}>{s.text}</span>))}
                </span>
              </Rise>
            ))}
          </ul>
          <div className="relative z-10 mt-auto grid grid-cols-2 gap-[3cqw]">
            {[
              { tag: "FLEX", ref: flexRef, line: flex.line, bg: "var(--accent)", fg: "#1b0b3a" },
              { tag: "GRIND", ref: grindRef, line: grind.line, bg: "var(--accent2)", fg: "#fff1dc" },
            ].map((x, i) => (
              <Pop key={x.tag} delay={1.8 + i * 0.25} rotate={i ? 2 : -2} className="rounded-[18px] border-[3px] border-fg p-[3cqw]" style={{ background: x.bg, color: x.fg }}>
                <div className="label text-[max(11px,2.8cqw)]">{x.tag}</div>
                <div className="display text-[8cqw] leading-none">{x.ref?.display ?? "?"}</div>
                <div className="text-[max(11px,2.8cqw)] font-bold">{x.ref?.label}</div>
                <div className="mt-1 text-[max(11px,2.8cqw)] leading-snug opacity-90">{p.txt(x.line)}</div>
              </Pop>
            ))}
          </div>
        </>
      )}
    </SlideShell>
  );
}

/* 15 ─ Awards */
export function AwardsSlide(p: SlideProps) {
  const awards = p.b.copy.awards.slice(0, 5);
  const { still } = useClock();
  return (
    <SlideShell palette="ember">
      <Kicker>Prisceremonin</Kicker>
      <WordSlam text="Och priset går till…" delay={0.15} className="display relative z-10 text-[12cqw]" />
      <ul className="relative z-10 mt-[3cqh] space-y-[1.4cqh]">
        {awards.map((a, i) => (
          <motion.li
            key={a.title}
            className="flex items-center gap-[3cqw] rounded-[18px] border-[3px] border-fg bg-[#fff1dc] p-[2.5cqw] text-[#1b0b3a] shadow-[4px_4px_0_#1b0b3a]"
            initial={still ? false : { x: i % 2 ? "-120%" : "120%", rotate: i % 2 ? -8 : 8 }}
            animate={{ x: 0, rotate: i % 2 ? 1 : -1 }}
            transition={still ? { duration: 0 } : { type: "spring", stiffness: 200, damping: 20, delay: 0.9 + i * 0.45 }}
          >
            <span className="grid h-[13cqw] w-[13cqw] shrink-0 place-items-center rounded-full border-[3px] border-[#1b0b3a] bg-[#ffd23f] text-[7cqw]">{a.emoji}</span>
            <span className="min-w-0 flex-1">
              <span className="chunk block text-[4.6cqw]">{a.title}</span>
              <span className="block text-[max(11px,3cqw)] leading-snug">{p.txt(a.line)}</span>
            </span>
            <span className="display shrink-0 text-[6.5cqw]">{p.b.refs[a.statRef]?.display ?? ""}</span>
          </motion.li>
        ))}
      </ul>
    </SlideShell>
  );
}

/* 16 ─ Predictions */
export function PredictionsSlide(p: SlideProps) {
  const preds = p.b.copy.predictions.slice(0, 3);
  return (
    <SlideShell palette="lilac">
      <span className="pointer-events-none absolute -right-[8cqw] top-[8cqh] text-[42cqw] opacity-90" style={{ animation: "float 4s ease-in-out infinite", ["--r" as string]: "-8deg" }}>
        🔮
      </span>
      <Kicker>Spådomar</Kicker>
      <Headline p={p} size="12.5cqw" className="max-w-[70cqw]" />
      <Sub p={p} delay={0.8} className="mt-[1.5cqh] max-w-[70cqw]" />
      <ol className="relative z-10 mt-[4cqh] space-y-[2cqh]">
        {preds.map((pr, i) => (
          <Rise as="li" key={i} delay={1.2 + i * 1.3} className="card flex gap-[3cqw] p-[3.5cqw]">
            <span className="display text-[10cqw] leading-none text-accent2">{i + 1}</span>
            <Scramble text={p.txt(pr)} delay={1.3 + i * 1.3} duration={0.9} className="text-[max(13px,3.8cqw)] font-bold leading-snug" />
          </Rise>
        ))}
      </ol>
      <Roast p={p} delay={5.3} rotate={-2} />
    </SlideShell>
  );
}

/* 17 ─ Summary + share */
export function SummarySlide(p: SlideProps) {
  const a = useStoryActions();
  return (
    <SlideShell palette="ink" className="items-center !pt-[9cqh] text-center">
      <Headline p={p} size="11cqw" />
      <Rise delay={0.6} className="relative z-10 mt-[2cqh] w-[46cqw] overflow-hidden rounded-[14px] border-[3px] border-fg shadow-[6px_6px_0_var(--accent)]">
        <Scaled width={1080} height={1920}>
          <ShareCard b={p.b} format="story" />
        </Scaled>
      </Rise>
      <Fade delay={1.1} className="relative z-10 mt-[2.5cqh] flex w-full flex-col gap-[1.2cqh]" >
        <button className="btn btn-accent w-full" onClick={a.share} data-nav-ignore>
          Ladda ner delningsbild ↓
        </button>
        <div className="grid grid-cols-2 gap-[2cqw]">
          <button className="btn btn-ghost !px-2 text-[14px]" onClick={a.explore} data-nav-ignore>
            Utforska allt
          </button>
          <button className="btn btn-ghost !px-2 text-[14px]" onClick={a.compare} data-nav-ignore>
            Jämför
          </button>
          <button className="btn btn-ghost !px-2 text-[14px]" onClick={a.exportForFriend} data-nav-ignore>
            Exportera för kompis
          </button>
          <button className="btn btn-ghost !px-2 text-[14px]" onClick={a.replay} data-nav-ignore>
            Spela igen ↺
          </button>
        </div>
        {a.canRegenerate && (
          <button className="btn btn-ghost w-full text-[14px]" onClick={a.regenerate} disabled={a.regenerating} data-nav-ignore>
            {a.regenerating ? "Claude skriver om…" : "Generera om texterna med Claude"}
          </button>
        )}
      </Fade>
      <Fade delay={1.6} className="relative z-10 mt-auto pt-[2cqh] text-[max(11px,2.8cqw)] opacity-70">
        {p.txt(p.copy.roast)}
      </Fade>
    </SlideShell>
  );
}

export { CountUp };
