"use client";

import { motion } from "motion/react";
import { formatKr } from "@/lib/normalize/amount";
import { MONTHS_SV } from "@/lib/stats/build";
import { useClock, useTr, EASE_EXPO } from "../../motion/clock";
import { Blob, CountUp, Fade, GrowBar, Marquee, Pop, Rise, Stamp, useSchedule } from "../../motion/primitives";
import { hit, riser } from "@/lib/sfx/synth";
import { Headline, Kicker, Roast, SlideShell, Sub, type SlideProps } from "../kit";

function fitSize(text: string, max = 22, budget = 150) {
  return `${Math.min(max, budget / Math.max(1, text.length))}cqw`;
}

/* 1 ─ Intro */
export function IntroSlide(p: SlideProps) {
  const { still, playing } = useClock();
  useSchedule(playing && !still, [{ at: 0, fn: () => riser(1.5) }]);
  return (
    <SlideShell palette="ink" className="justify-center">
      <Blob seed={3} color="var(--accent2)" className="-left-[34cqw] -top-[16cqh] w-[95cqw]" speed={9} />
      <Blob seed={7} color="var(--accent)" className="-bottom-[14cqh] -right-[40cqw] w-[105cqw]" delay={0.15} speed={11} />
      <Blob seed={12} color="#2747ff" className="right-[2cqw] top-[14cqh] w-[34cqw]" delay={0.3} speed={7} />
      <Blob seed={19} color="#ff5a1f" className="bottom-[22cqh] left-[4cqw] w-[22cqw]" delay={0.45} speed={6} />
      {!still && <Countdown />}
      <div className="relative z-10 rounded-[28px] bg-[color-mix(in_oklab,var(--bg)_70%,transparent)] p-[5cqw] backdrop-blur-md">
        <Kicker delay={still ? 0 : 1.75}>Inofficiell · Bankåret 2026</Kicker>
        <Headline p={p} delay={still ? 0 : 1.85} size="16cqw" />
        <Sub p={p} delay={still ? 0 : 2.7} className="mt-[2.5cqh]" />
      </div>
      <Roast p={p} delay={still ? 0 : 3.4} className="!mt-[4cqh]" rotate={3} />
    </SlideShell>
  );
}

function Countdown() {
  const { playing } = useClock();
  useSchedule(playing, [0, 0.5, 1.0].map((s, i) => ({ at: s * 1000 + 80, fn: () => hit(0.6 + i * 0.25) })));
  return (
    <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center">
      {["3", "2", "1"].map((n, i) => (
        <motion.div
          key={n}
          className="display absolute text-[60cqw] text-accent"
          initial={{ opacity: 0, scale: 2.4, rotate: -12 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [2.4, 1, 0.95, 0.4], rotate: [-12, 0, 2, 20] }}
          transition={{ duration: 0.55, delay: i * 0.5, times: [0, 0.3, 0.7, 1], ease: "easeOut" }}
        >
          {n}
        </motion.div>
      ))}
    </div>
  );
}

/* 2 ─ Total spent */
export function TotalSlide(p: SlideProps) {
  const { stats } = p.b;
  const names = [...new Set([...stats.merchants.topBySpend, ...stats.merchants.topByCount].map((m) => m.name))];
  const display = formatKr(stats.money.spentOre);
  return (
    <SlideShell palette="ember">
      <div className="pointer-events-none absolute inset-x-[-20%] top-[30%] -rotate-[9deg] space-y-[1cqh] opacity-25">
        <Marquee items={names} speed={38} itemClassName="display text-[13cqw] outline-text" />
        <Marquee items={[...names].reverse()} speed={30} dir="right" itemClassName="display text-[13cqw]" />
        <Marquee items={names.slice(3).concat(names.slice(0, 3))} speed={44} itemClassName="display text-[13cqw] outline-text" />
      </div>
      <Kicker>Du spenderade totalt</Kicker>
      <Headline p={p} size="12cqw" />
      <div className="relative z-10 mt-[5cqh]">
        <motion.div
          className="display inline-block rounded-[20px] bg-fg px-[3cqw] pb-[1.5cqh] pt-[2.5cqh] text-bg"
          style={{ fontSize: fitSize(display, 17, 160) }}
          initial={{ rotate: -2 }}
          animate={{ rotate: [-2, 1.5, -2] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        >
          <CountUp value={stats.money.spentOre} format={(n) => formatKr(n)} duration={2.2} delay={0.7} />
        </motion.div>
      </div>
      <Sub p={p} delay={2.2} className="mt-[4cqh]" />
      <Roast p={p} delay={3} rotate={-4} />
    </SlideShell>
  );
}

/* 3 ─ In vs out */
export function InOutSlide(p: SlideProps) {
  const { money } = p.b.stats;
  const max = Math.max(money.incomeOre, money.spentOre, 1);
  const positive = money.netOre >= 0;
  return (
    <SlideShell palette="cobalt">
      <Kicker>Pengar in vs pengar ut</Kicker>
      <Headline p={p} size="12cqw" />
      <div className="relative z-10 mt-[3cqh] flex flex-1 items-end gap-[5cqw] pb-[2cqh]">
        {[
          { label: "In", ore: money.incomeOre, color: "var(--accent2)", d: 0.6 },
          { label: "Ut", ore: money.spentOre, color: "var(--accent)", d: 0.9 },
        ].map((bar) => (
          <div key={bar.label} className="flex h-full flex-1 flex-col justify-end">
            <Rise delay={bar.d + 0.5} y={10} className="mb-[1cqh]">
              <div className="label text-[max(12px,3.2cqw)]">{bar.label}</div>
              <CountUp value={bar.ore} format={(n) => formatKr(n)} delay={bar.d} className="chunk text-[6.4cqw]" />
            </Rise>
            <GrowBar pct={(bar.ore / max) * 100} delay={bar.d} className="w-full rounded-t-[18px] border-[3px] border-fg" style={{ background: bar.color }} />
          </div>
        ))}
        <Stamp delay={2.1} rotate={-10} className="absolute left-1/2 top-[18%] -translate-x-1/2">
          <div className="display whitespace-nowrap rounded-xl border-[4px] border-fg bg-bg px-[3cqw] pt-[1cqh] text-[11cqw]" style={{ color: positive ? "var(--accent2)" : "var(--accent)" }}>
            {formatKr(money.netOre, { sign: true })}
          </div>
        </Stamp>
      </div>
      <Sub p={p} delay={2.4} />
      <Roast p={p} delay={3} className="!mt-[2.5cqh]" />
    </SlideShell>
  );
}

/* 4 ─ Months */
export function MonthsSlide(p: SlideProps) {
  const { money, period } = p.b.stats;
  const last = Number(period.to.slice(5, 7)) - 1;
  const months = money.monthly.filter((m) => m.month <= last);
  const max = Math.max(...months.map((m) => m.spentOre), 1);
  const tr = useTr();
  return (
    <SlideShell palette="acid">
      <Kicker>Månad för månad</Kicker>
      <Headline p={p} size="12.5cqw" />
      <div className="relative z-10 mt-[4cqh] flex h-[36cqh] items-end gap-[1.2cqw]">
        {months.map((m, i) => {
          const worst = m.month === money.worstMonth.month;
          return (
            <div key={m.month} className="relative flex h-full flex-1 flex-col items-center justify-end">
              {worst && (
                <>
                  <Pop delay={1.9} rotate={-10} className="absolute z-20 -translate-y-[1cqh]" style={{ bottom: `${(m.spentOre / max) * 100}%` }}>
                    <span className="sticker whitespace-nowrap text-[3.4cqw]">AJ.</span>
                  </Pop>
                  <motion.div
                    className="absolute bottom-0 w-full rounded-t-lg border-[3px] border-accent"
                    style={{ height: `${(m.spentOre / max) * 100}%` }}
                    animate={{ scale: [0.95, 1.25], opacity: [0.9, 0] }}
                    transition={tr({ duration: 1.3, repeat: Infinity, delay: 1.8 })}
                  />
                </>
              )}
              <GrowBar
                pct={(m.spentOre / max) * 100}
                delay={0.5 + i * 0.07}
                className="w-full rounded-t-lg border-[2.5px] border-fg"
                style={{ background: worst ? "var(--accent)" : "var(--fg)" }}
              />
              <span className="label mt-[1cqh] text-[max(10px,2.6cqw)] !tracking-normal">{MONTHS_SV[m.month].slice(0, 1)}</span>
            </div>
          );
        })}
      </div>
      <Sub p={p} delay={1.8} className="mt-[3cqh]" />
      <Roast p={p} delay={2.6} rotate={2} />
    </SlideShell>
  );
}

/* 5 ─ Payday */
export function PaydaySlide(p: SlideProps) {
  const { payday } = p.b.stats;
  const days = payday.avgDaysTo50 ?? 0;
  const { still } = useClock();
  const drain = Math.max(0.6, Math.min(4, days / 7));
  return (
    <SlideShell palette="bubblegum">
      <Kicker>Lönehelgen</Kicker>
      <Headline p={p} size="12cqw" />
      <div className="relative z-10 mt-[3cqh] flex items-end gap-[3cqw]">
        <div className="display text-[38cqw] leading-[0.8]">
          <CountUp value={days} format={(n) => (Math.round(n * 10) / 10).toLocaleString("sv-SE")} duration={1.4} delay={0.5} />
        </div>
        <div className="chunk pb-[2cqh] text-[7cqw] leading-none">
          dagar
          <br />
          <span className="text-[4cqw] font-medium">till halva är borta</span>
        </div>
      </div>
      {/* The tank drains to 50 % */}
      <div className="relative z-10 mt-[2cqh] h-[8cqh] w-full overflow-hidden rounded-full border-[3px] border-fg bg-bg">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full bg-accent"
          initial={still ? false : { width: "100%" }}
          animate={{ width: "50%" }}
          transition={still ? { duration: 0 } : { duration: drain, delay: 1.2, ease: [0.6, 0, 0.4, 1] }}
        />
        <div className="absolute inset-y-0 left-1/2 w-[3px] bg-fg" />
        <span className="label absolute left-[3cqw] top-1/2 -translate-y-1/2 text-[max(11px,2.8cqw)]">lön ↓</span>
        <span className="label absolute right-[3cqw] top-1/2 -translate-y-1/2 text-[max(11px,2.8cqw)]">dag {Math.round(days)}</span>
      </div>
      {payday.perMonth.length > 0 && (
        <div className="relative z-10 mt-[3cqh] flex items-end gap-[1cqw]">
          {payday.perMonth.map((m, i) => (
            <div key={i} className="flex flex-1 flex-col items-center">
              <div className="flex h-[8cqh] w-full items-end">
                <GrowBar pct={(m.days / 31) * 100} delay={1.6 + i * 0.05} className="w-full rounded-md bg-fg" />
              </div>
              <span className="mt-1 text-[max(10px,2.4cqw)] font-bold">{MONTHS_SV[m.month].slice(0, 1)}</span>
            </div>
          ))}
        </div>
      )}
      <Sub p={p} delay={2.3} className="mt-[3cqh]" />
      {payday.first72hOre !== null && (
        <Fade delay={2.8} className="relative z-10 mt-[1.5cqh] text-[max(13px,3.6cqw)] font-medium">
          Första 72 timmarna efter lön: <b className="chunk">{formatKr(payday.first72hOre)}</b>
        </Fade>
      )}
      <Roast p={p} delay={3.3} />
    </SlideShell>
  );
}

export { fitSize, EASE_EXPO };
