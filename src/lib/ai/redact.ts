import type { WrappedStats } from "../stats/build";
import type { StatRef } from "../stats/refs";
import { BUCKET_META } from "../types";

/** Keys never sent to Claude even though they exist locally. */
const BLOCKED_REFS = new Set(["lowestBalance", "lowestBalanceDate"]);

/** Strip anything that looks like an account number, card number, phone or personnummer. */
export function scrub(s: string): string {
  return s
    .replace(/\b\d{6,8}[-+]?\d{4}\b/g, "[nr]") // personnummer
    .replace(/\+?46[\s-]?\d[\d\s-]{6,}/g, "[tel]")
    .replace(/\b0\d{1,3}[\s-]?\d{5,}\b/g, "[tel]")
    .replace(/\b0\d{1,3}[\s-]?\d{2,3}[\s-]?\d{2}[\s-]?\d{2}\b/g, "[tel]")
    .replace(/\b\d[\d\s-]{7,}\d\b/g, "[nr]");
}

const r100 = (ore: number) => Math.round(ore / 10000) * 100; // to nearest 100 kr

/**
 * What Claude sees: rounded aggregates, merchant names, pseudonymised
 * Swish partners. No transactions, account numbers, balances, real names
 * or Swish memo text.
 */
export function redactForClaude(stats: WrappedStats, refs: Record<string, StatRef>) {
  const registry = Object.fromEntries(
    Object.entries(refs)
      .filter(([k]) => !BLOCKED_REFS.has(k))
      .map(([k, v]) => [k, { label: v.label, display: scrub(v.display) }]),
  );
  return {
    period: stats.period,
    statRegistry: registry,
    overview: {
      spentKr: r100(stats.money.spentOre),
      incomeKr: r100(stats.money.incomeOre),
      savedKr: r100(stats.money.savedOre),
      monthlySpendKr: stats.money.monthly.map((m) => r100(m.spentOre)),
    },
    categories: stats.categories.map((c) => ({ bucket: c.bucket, label: BUCKET_META[c.bucket].label, sharePct: Math.round(c.share * 100), kr: r100(c.ore), count: c.count })),
    topMerchants: stats.merchants.topBySpend.map((m) => ({ name: scrub(m.name), kr: r100(m.ore), visits: m.count, bucket: m.bucket })),
    mostVisited: stats.merchants.topByCount.slice(0, 5).map((m) => ({ name: scrub(m.name), visits: m.count })),
    signature: stats.signature.map((s) => ({ tag: s.tag, count: s.count, kr: r100(s.ore), topPlace: scrub(s.topPlace) })),
    subscriptions: stats.subscriptions.list.map((s) => ({ name: scrub(s.name), monthlyKr: Math.round(s.monthlyOre / 100), months: s.months })),
    payday: { avgDaysTo50: stats.payday.avgDaysTo50, first72hKr: stats.payday.first72hOre === null ? null : r100(stats.payday.first72hOre) },
    calendar: {
      topWeekday: stats.calendar.topWeekday,
      weekendSharePct: stats.calendar.weekendSharePct,
      busiestDay: stats.calendar.busiestDay ? { date: stats.calendar.busiestDay.date, count: stats.calendar.busiestDay.count, places: [...new Set(stats.calendar.busiestDay.merchants.map(scrub))] } : null,
      noSpendStreakDays: stats.calendar.noSpendStreak?.days ?? 0,
    },
    swish: {
      sent: stats.swish.sentCount,
      received: stats.swish.receivedCount,
      partners: stats.swish.partners.slice(0, 8).map((p) => ({ alias: p.alias, count: p.count, sentKr: r100(p.sentOre), receivedKr: r100(p.receivedOre) })),
      topEmojis: stats.swish.emojiTop,
      lateNight: stats.swish.lateNightCount,
    },
    records: {
      biggest: stats.records.biggest ? { name: scrub(stats.records.biggest.name), kr: Math.round(stats.records.biggest.ore / 100) } : null,
      smallest: stats.records.smallest ? { name: scrub(stats.records.smallest.name), kr: Math.round(stats.records.smallest.ore / 100) } : null,
    },
    features: stats.features,
  };
}
export type ClaudePayload = ReturnType<typeof redactForClaude>;
