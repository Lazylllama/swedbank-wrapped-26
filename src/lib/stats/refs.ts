import { formatKr, formatNumber } from "../normalize/amount";
import { BUCKET_META } from "../types";
import { MONTHS_SV_LONG, WEEKDAYS_SV, type WrappedStats } from "./build";

export interface StatRef {
  label: string;
  /** Pre-formatted for display. The UI always shows this, never a number Claude wrote. */
  display: string;
  value: number | string;
}

const SIG_LABEL: Record<string, string> = {
  kaffe: "Kaffeköp",
  systemet: "Systembolaget-besök",
  snabbmat: "Snabbmatsbesök",
  leverans: "Hemleveranser",
  streaming: "Streamingdragningar",
  gaming: "Spelköp",
  klarna: "Klarna-betalningar",
  kollektivtrafik: "Kollektivtrafikköp",
  gym: "Gymdragningar",
  taxi: "Taxiresor",
};

/**
 * Flat registry of every number a slide or award can cite. Claude only gets
 * the keys + labels + displays, and must cite a key instead of inventing a
 * figure; the UI resolves keys back to these displays.
 */
export function buildStatRefs(s: WrappedStats): Record<string, StatRef> {
  const r: Record<string, StatRef> = {};
  const kr = (key: string, label: string, ore: number) => (r[key] = { label, display: formatKr(ore), value: ore });
  const n = (key: string, label: string, v: number, suffix = "") => (r[key] = { label, display: `${formatNumber(v)}${suffix.replace(/^ /, "\u00a0")}`, value: v });
  const t = (key: string, label: string, v: string) => (r[key] = { label, display: v, value: v });

  kr("spent", "Totalt spenderat", s.money.spentOre);
  kr("income", "Totalt in", s.money.incomeOre);
  kr("net", "Netto (in minus ut)", s.money.netOre);
  kr("saved", "Flyttat till sparkonto", s.money.savedOre);
  n("savingsRate", "Sparkvot", s.money.savingsRatePct, " %");
  kr("perDay", "Snitt per dag", s.money.avgPerDayOre);
  t("worstMonth", "Dyraste månaden", MONTHS_SV_LONG[s.money.worstMonth.month]);
  kr("worstMonthSpent", "Spenderat dyraste månaden", s.money.worstMonth.spentOre);
  t("calmestMonth", "Lugnaste månaden", MONTHS_SV_LONG[s.money.calmestMonth.month]);
  if (s.money.lowestBalance) {
    kr("lowestBalance", "Lägsta saldo", s.money.lowestBalance.ore);
    t("lowestBalanceDate", "Datum för lägsta saldo", s.money.lowestBalance.date);
  }
  if (s.payday.avgDaysTo50 !== null) n("paydayDays", "Dagar efter lön tills halva lönen-cykelns pengar var borta", s.payday.avgDaysTo50, " dagar");
  if (s.payday.first72hOre !== null) kr("payday72h", "Spenderat första 72 h efter lön (snitt)", s.payday.first72hOre);

  s.merchants.topBySpend.slice(0, 5).forEach((m, i) => {
    t(`top${i + 1}Name`, `Butik #${i + 1} (spend)`, m.name);
    kr(`top${i + 1}Spent`, `Spenderat hos ${m.name}`, m.ore);
    n(`top${i + 1}Visits`, `Köp hos ${m.name}`, m.count, " köp");
  });
  if (s.merchants.topByCount[0]) {
    t("regularName", "Mest besökta stället", s.merchants.topByCount[0].name);
    n("regularVisits", "Besök hos stamstället", s.merchants.topByCount[0].count, " besök");
  }
  if (s.merchants.loyalty) n("loyaltyWeeks", `Veckor i rad hos ${s.merchants.loyalty.name}`, s.merchants.loyalty.weeks, " veckor");
  n("uniqueMerchants", "Olika butiker", s.merchants.uniqueCount);
  n("oneHitWonders", "Butiker du bara handlade i en gång", s.merchants.oneHitWonders);

  s.categories.slice(0, 5).forEach((c, i) => {
    t(`cat${i + 1}`, `Kategori #${i + 1}`, BUCKET_META[c.bucket].label);
    kr(`cat${i + 1}Spent`, `Spenderat på ${BUCKET_META[c.bucket].label}`, c.ore);
    n(`cat${i + 1}Share`, `Andel ${BUCKET_META[c.bucket].label}`, Math.round(c.share * 100), " %");
  });

  t("topWeekday", "Dyraste veckodagen", WEEKDAYS_SV[s.calendar.topWeekday]);
  n("weekendShare", "Andel som spenderades på helger", s.calendar.weekendSharePct, " %");
  if (s.calendar.busiestDay) {
    t("busiestDayDate", "Mest intensiva dagen", s.calendar.busiestDay.date);
    n("busiestDayCount", "Köp den mest intensiva dagen", s.calendar.busiestDay.count, " köp");
  }
  if (s.calendar.noSpendStreak) n("noSpendStreak", "Längsta svit utan köp", s.calendar.noSpendStreak.days, " dagar");

  n("swishSent", "Swishar skickade", s.swish.sentCount);
  kr("swishSentKr", "Swishat iväg", s.swish.sentOre);
  n("swishReceived", "Swishar mottagna", s.swish.receivedCount);
  kr("swishReceivedKr", "Swishat in", s.swish.receivedOre);
  if (s.swish.partners[0]) {
    t("swishTop", "Swish-bästis (pseudonym)", s.swish.partners[0].alias);
    n("swishTopCount", "Swishar med swish-bästisen", s.swish.partners[0].count, " swishar");
  }
  if (s.swish.biggest) kr("swishBiggest", "Största swishen", s.swish.biggest.ore);
  n("swishLateNight", "Swishar mellan 00 och 05", s.swish.lateNightCount);

  n("subsCount", "Prenumerationer", s.subscriptions.list.length);
  kr("subsYearly", "Prenumerationer per år", s.subscriptions.totalYearlyOre);
  kr("subsMonthly", "Prenumerationer per månad", s.subscriptions.totalMonthlyOre);

  for (const sig of s.signature) {
    n(`sig_${sig.tag}`, SIG_LABEL[sig.tag] ?? sig.tag, sig.count, " st");
    kr(`sig_${sig.tag}Kr`, `${SIG_LABEL[sig.tag] ?? sig.tag} totalt`, sig.ore);
  }

  if (s.records.biggest) {
    kr("biggest", "Största köpet", s.records.biggest.ore);
    t("biggestName", "Största köpet, var", s.records.biggest.name);
  }
  if (s.records.smallest) {
    kr("smallest", "Minsta köpet", s.records.smallest.ore);
    t("smallestName", "Minsta köpet, var", s.records.smallest.name);
  }
  kr("avgCard", "Snittköp med kort", s.records.avgCardOre);
  n("roundPct", "Andel jämna hundralappar", s.records.roundNumberPct, " %");
  n("txnCount", "Transaktioner totalt", s.counts.txns);
  return r;
}
