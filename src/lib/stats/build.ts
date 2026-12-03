import { isIncome, isSpend } from "../normalize/transaction";
import { MERCHANT_RULES, type SignatureTag } from "../normalize/merchants";
import { BUCKETS, type Bucket, type Dataset } from "../types";

export const MONTHS_SV = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"] as const;
export const MONTHS_SV_LONG = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"] as const;
export const WEEKDAYS_SV = ["måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag", "söndag"] as const;

export interface MerchantStat {
  name: string;
  ore: number;
  count: number;
  bucket: Bucket;
  share: number;
}

export interface SwishPartner {
  alias: string;
  /** Real name, kept locally only. Never sent to Claude. */
  name: string;
  sentOre: number;
  receivedOre: number;
  count: number;
  netOre: number;
}

export interface Subscription {
  name: string;
  monthlyOre: number;
  months: number;
  yearlyOre: number;
  bucket: Bucket;
}

export interface SignatureStat {
  tag: SignatureTag;
  count: number;
  ore: number;
  topPlace: string;
}

export interface WrappedStats {
  version: 1;
  period: { from: string; to: string; days: number };
  counts: { txns: number; spendTxns: number; accounts: number };
  money: {
    spentOre: number;
    incomeOre: number;
    netOre: number;
    savedOre: number;
    savingsRatePct: number;
    monthly: { month: number; spentOre: number; incomeOre: number }[];
    worstMonth: { month: number; spentOre: number };
    calmestMonth: { month: number; spentOre: number };
    lowestBalance: { date: string; ore: number } | null;
    balanceSeries: { date: string; ore: number }[];
    avgPerDayOre: number;
  };
  payday: { avgDaysTo50: number | null; perMonth: { month: number; days: number }[]; first72hOre: number | null; salaryCount: number };
  merchants: {
    topBySpend: MerchantStat[];
    topByCount: MerchantStat[];
    uniqueCount: number;
    oneHitWonders: number;
    first: { date: string; name: string; ore: number } | null;
    last: { date: string; name: string; ore: number } | null;
    loyalty: { name: string; weeks: number; visits: number } | null;
    /** ISO week numbers (1-53) with at least one visit to topByCount[0]. */
    regularWeeks: number[];
  };
  categories: { bucket: Bucket; ore: number; share: number; count: number }[];
  calendar: {
    daily: { date: string; ore: number; count: number }[];
    weekdayAvgOre: number[];
    topWeekday: number;
    busiestDay: { date: string; count: number; ore: number; merchants: string[] } | null;
    noSpendStreak: { from: string; to: string; days: number } | null;
    weekendSharePct: number;
  };
  swish: {
    sentCount: number;
    sentOre: number;
    receivedCount: number;
    receivedOre: number;
    partners: SwishPartner[];
    biggest: { ore: number; alias: string; message?: string; date: string } | null;
    emojiTop: { emoji: string; count: number }[];
    wordTop: { word: string; count: number }[];
    lateNightCount: number;
    enrichedPct: number;
  };
  subscriptions: { list: Subscription[]; totalYearlyOre: number; totalMonthlyOre: number };
  signature: SignatureStat[];
  records: {
    biggest: { name: string; ore: number; date: string } | null;
    smallest: { name: string; ore: number; date: string } | null;
    avgCardOre: number;
    roundNumberPct: number;
    refunds: { count: number; ore: number };
  };
  features: Record<string, number>;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const month = (d: string) => Number(d.slice(5, 7)) - 1;
const dayIndex = (d: string) => Math.floor(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000);
const fromIndex = (i: number) => new Date(i * 86400000).toISOString().slice(0, 10);
/** Monday = 0 */
const weekday = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
const isoWeekKey = (d: string) => {
  const date = new Date(`${d}T00:00:00Z`);
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((date.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  return date.getUTCFullYear() * 100 + week;
};

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const EMOJI_RE = /\p{Extended_Pictographic}/gu;
const STOPWORDS = new Set(["och", "till", "för", "tack", "från", "med", "det", "att", "en", "the", "for"]);

/** Placeholder name the normaliser uses when a row has no description at all. */
export const UNKNOWN_MERCHANT = "Okänd";

export function buildWrapped(ds: Dataset): WrappedStats {
  const { txns } = ds;
  const spend = txns.filter(isSpend);
  const income = txns.filter(isIncome);
  const spentOre = -sum(spend.map((t) => t.amountOre));
  const incomeOre = sum(income.map((t) => t.amountOre));
  const periodDays = dayIndex(ds.period.to) - dayIndex(ds.period.from) + 1;

  // Savings: money moved into savings accounts (own transfers landing on savings).
  const savingsKeys = new Set(ds.accounts.filter((a) => a.kind === "savings").map((a) => a.key));
  const savedOre = sum(txns.filter((t) => t.kind === "transfer_own" && savingsKeys.has(t.accountKey)).map((t) => t.amountOre));

  // Monthly
  const monthly = Array.from({ length: 12 }, (_, m) => ({ month: m, spentOre: 0, incomeOre: 0 }));
  for (const t of spend) monthly[month(t.date)].spentOre -= t.amountOre;
  for (const t of income) monthly[month(t.date)].incomeOre += t.amountOre;
  const lastMonth = month(ds.period.to);
  const activeMonths = monthly.filter((m) => m.month <= lastMonth && m.month >= month(ds.period.from));
  // Exclude a partial current month from worst/calmest picks when it's very early.
  const fullMonths = activeMonths.filter((m) => m.month < lastMonth || Number(ds.period.to.slice(8, 10)) >= 20);
  const worst = [...fullMonths].sort((a, b) => b.spentOre - a.spentOre)[0] ?? activeMonths[0];
  const calmest = [...fullMonths].sort((a, b) => a.spentOre - b.spentOre)[0] ?? activeMonths[0];

  // Balance across transaction accounts, from accountingBalance where present.
  const txAccounts = new Set(ds.accounts.filter((a) => a.kind === "transaction").map((a) => a.key));
  const lastBalanceByAccountByDay = new Map<string, Map<string, number>>();
  for (const t of txns) {
    if (!txAccounts.has(t.accountKey) || t.balanceAfterOre === undefined) continue;
    const m = lastBalanceByAccountByDay.get(t.accountKey) ?? new Map<string, number>();
    m.set(t.date, t.balanceAfterOre);
    lastBalanceByAccountByDay.set(t.accountKey, m);
  }
  const balanceDaily: { date: string; ore: number }[] = [];
  if (lastBalanceByAccountByDay.size) {
    const current = new Map<string, number>();
    for (let i = dayIndex(ds.period.from); i <= dayIndex(ds.period.to); i++) {
      const d = fromIndex(i);
      for (const [acc, m] of lastBalanceByAccountByDay) if (m.has(d)) current.set(acc, m.get(d)!);
      if (current.size) balanceDaily.push({ date: d, ore: sum([...current.values()]) });
    }
  }
  const lowestBalance = balanceDaily.length ? balanceDaily.reduce((a, b) => (b.ore < a.ore ? b : a)) : null;
  const balanceSeries = balanceDaily.filter((_, i) => i % 7 === 0 || i === balanceDaily.length - 1);

  // Payday curve
  const salaries = txns.filter((t) => t.kind === "salary").sort((a, b) => a.date.localeCompare(b.date));
  const salaryDates = [...new Set(salaries.map((s) => s.date))];
  const perMonth: { month: number; days: number }[] = [];
  const first72: number[] = [];
  for (let i = 0; i < salaryDates.length; i++) {
    const s = dayIndex(salaryDates[i]);
    const e = i + 1 < salaryDates.length ? dayIndex(salaryDates[i + 1]) : dayIndex(ds.period.to) + 1;
    if (i + 1 >= salaryDates.length && e - s < 20) continue; // partial last cycle
    const inCycle = spend.filter((t) => t.kind !== "autogiro" && dayIndex(t.date) >= s && dayIndex(t.date) < e);
    const total = -sum(inCycle.map((t) => t.amountOre));
    if (!total) continue;
    let acc = 0;
    let days = e - s;
    const byDay = new Map<number, number>();
    for (const t of inCycle) byDay.set(dayIndex(t.date), (byDay.get(dayIndex(t.date)) ?? 0) - t.amountOre);
    for (let d = s; d < e; d++) {
      acc += byDay.get(d) ?? 0;
      if (acc >= total / 2) {
        days = d - s + 1;
        break;
      }
    }
    perMonth.push({ month: month(salaryDates[i]), days });
    first72.push(sum([0, 1, 2].map((k) => byDay.get(s + k) ?? 0)));
  }

  // Merchants (card-ish spend only, Swish people handled separately)
  const merchantSpend = spend.filter((t) => t.kind === "card" || t.kind === "autogiro" || t.kind === "einvoice");
  const byMerchant = new Map<string, { ore: number; count: number; bucket: Bucket; dates: string[] }>();
  for (const t of merchantSpend) {
    if (t.merchantRaw === UNKNOWN_MERCHANT) continue; // "Okänd" is not a place you can be a regular at
    const m = byMerchant.get(t.merchantRaw) ?? { ore: 0, count: 0, bucket: t.bucket, dates: [] };
    m.ore -= t.amountOre;
    m.count++;
    m.dates.push(t.date);
    byMerchant.set(t.merchantRaw, m);
  }
  const merchantTotal = sum([...byMerchant.values()].map((m) => m.ore)) || 1;
  const merchantList: MerchantStat[] = [...byMerchant.entries()].map(([name, m]) => ({ name, ore: m.ore, count: m.count, bucket: m.bucket, share: m.ore / merchantTotal }));
  const topBySpend = [...merchantList].filter((m) => m.bucket !== "boende").sort((a, b) => b.ore - a.ore).slice(0, 10);
  const topByCount = [...merchantList].sort((a, b) => b.count - a.count || b.ore - a.ore).slice(0, 10);

  let loyalty: WrappedStats["merchants"]["loyalty"] = null;
  for (const [name, m] of byMerchant) {
    const weeks = [...new Set(m.dates.map(isoWeekKey))].sort((a, b) => a - b);
    let best = 0;
    let run = 0;
    let prev = -999;
    for (const w of weeks) {
      run = w === prev + 1 || (w % 100 === 1 && prev % 100 >= 52) ? run + 1 : 1;
      prev = w;
      best = Math.max(best, run);
    }
    if (!loyalty || best > loyalty.weeks || (best === loyalty.weeks && m.count > loyalty.visits)) loyalty = { name, weeks: best, visits: m.count };
  }
  const cardOnly = merchantSpend.filter((t) => t.kind === "card" && t.merchantRaw !== UNKNOWN_MERCHANT);
  const firstCard = cardOnly[0];
  const lastCard = cardOnly[cardOnly.length - 1];

  // Categories
  const catMap = new Map<Bucket, { ore: number; count: number }>();
  for (const t of spend) {
    if (t.kind === "swish_out" || t.kind === "fee") continue;
    const c = catMap.get(t.bucket) ?? { ore: 0, count: 0 };
    c.ore -= t.amountOre;
    c.count++;
    catMap.set(t.bucket, c);
  }
  const catTotal = sum([...catMap.values()].map((c) => c.ore)) || 1;
  const categories = BUCKETS.map((b) => ({ bucket: b, ore: catMap.get(b)?.ore ?? 0, count: catMap.get(b)?.count ?? 0, share: (catMap.get(b)?.ore ?? 0) / catTotal }))
    .filter((c) => c.ore > 0)
    .sort((a, b) => b.ore - a.ore);

  // Subscriptions
  const subs: Subscription[] = [];
  for (const [name, m] of byMerchant) {
    if (m.bucket === "boende" || m.bucket === "mat" || m.bucket === "fika") continue;
    const rows = merchantSpend.filter((t) => t.merchantRaw === name);
    const months = new Set(rows.map((t) => t.date.slice(0, 7)));
    if (months.size < 3 || rows.length > months.size * 1.3) continue;
    const amounts = rows.map((t) => -t.amountOre);
    const med = median(amounts);
    if (!amounts.every((a) => Math.abs(a - med) <= med * 0.15)) continue;
    const gaps = rows.slice(1).map((t, i) => dayIndex(t.date) - dayIndex(rows[i].date));
    const g = median(gaps);
    if (g < 25 || g > 35) continue;
    subs.push({ name, monthlyOre: Math.round(med), months: months.size, yearlyOre: Math.round(med * 12), bucket: m.bucket });
  }
  subs.sort((a, b) => b.yearlyOre - a.yearlyOre);
  const subNames = new Set(subs.map((x) => x.name));


  // Calendar
  const dailyMap = new Map<string, { ore: number; count: number; merchants: string[] }>();
  for (const t of spend) {
    const d = dailyMap.get(t.date) ?? { ore: 0, count: 0, merchants: [] };
    d.ore -= t.amountOre;
    d.count++;
    d.merchants.push(t.merchantRaw);
    dailyMap.set(t.date, d);
  }
  const daily: WrappedStats["calendar"]["daily"] = [];
  const weekdayTotals = Array(7).fill(0);
  const weekdayDays = Array(7).fill(0);
  let streak = 0;
  let bestStreak: WrappedStats["calendar"]["noSpendStreak"] = null;
  for (let i = dayIndex(ds.period.from); i <= dayIndex(ds.period.to); i++) {
    const d = fromIndex(i);
    const v = dailyMap.get(d);
    // Card/swish activity only counts as "spent" day; autogiro bills do not break a no-spend streak.
    const discretionary = txns.some(
      (t) => t.date === d && isSpend(t) && t.kind !== "autogiro" && t.kind !== "fee" && t.kind !== "einvoice" && !subNames.has(t.merchantRaw),
    );
    daily.push({ date: d, ore: v?.ore ?? 0, count: v?.count ?? 0 });
    weekdayTotals[weekday(d)] += v?.ore ?? 0;
    weekdayDays[weekday(d)]++;
    if (!discretionary) {
      streak++;
      if (!bestStreak || streak > bestStreak.days) bestStreak = { from: fromIndex(i - streak + 1), to: d, days: streak };
    } else streak = 0;
  }
  const weekdayAvgOre = weekdayTotals.map((t, i) => Math.round(t / Math.max(1, weekdayDays[i])));
  const topWeekday = weekdayAvgOre.indexOf(Math.max(...weekdayAvgOre));
  let busiest: WrappedStats["calendar"]["busiestDay"] = null;
  for (const [date, d] of dailyMap) {
    if (!busiest || d.count > busiest.count || (d.count === busiest.count && d.ore > busiest.ore)) busiest = { date, count: d.count, ore: d.ore, merchants: d.merchants };
  }
  const weekendOre = sum(spend.filter((t) => weekday(t.date) >= 5).map((t) => -t.amountOre));

  // Swish
  const swishOut = txns.filter((t) => t.kind === "swish_out");
  const swishIn = txns.filter((t) => t.kind === "swish_in");
  const partnerMap = new Map<string, Omit<SwishPartner, "alias">>();
  for (const t of [...swishOut, ...swishIn]) {
    const name = t.swish?.name;
    if (!name) continue;
    const p = partnerMap.get(name) ?? { name, sentOre: 0, receivedOre: 0, count: 0, netOre: 0 };
    if (t.amountOre < 0) p.sentOre -= t.amountOre;
    else p.receivedOre += t.amountOre;
    p.count++;
    p.netOre = p.receivedOre - p.sentOre;
    partnerMap.set(name, p);
  }
  const partners: SwishPartner[] = [...partnerMap.values()]
    .sort((a, b) => b.count - a.count || b.sentOre - a.sentOre)
    .map((p, i) => ({ ...p, alias: `Person ${String.fromCharCode(65 + i)}` }));
  const aliasOf = (name?: string) => partners.find((p) => p.name === name)?.alias ?? "Någon";
  const biggestSwish = [...swishOut].sort((a, b) => a.amountOre - b.amountOre)[0];
  const emojiCounts = new Map<string, number>();
  const wordCounts = new Map<string, number>();
  for (const t of [...swishOut, ...swishIn]) {
    const msg = t.swish?.message;
    if (!msg) continue;
    for (const e of msg.match(EMOJI_RE) ?? []) emojiCounts.set(e, (emojiCounts.get(e) ?? 0) + 1);
    for (const w of msg.toLowerCase().replace(EMOJI_RE, "").split(/[^\p{L}]+/u)) {
      if (w.length < 3 || STOPWORDS.has(w)) continue;
      wordCounts.set(w, (wordCounts.get(w) ?? 0) + 1);
    }
  }
  const swishAll = [...swishOut, ...swishIn];
  const lateNightCount = swishAll.filter((t) => t.swish?.time && Number(t.swish.time.slice(0, 2)) < 5).length;

  // Signature stats via merchant rule tags
  const tagOf = new Map<string, SignatureTag[]>();
  for (const r of MERCHANT_RULES) if (r.tags) tagOf.set(r.name, r.tags);
  const sig = new Map<SignatureTag, { count: number; ore: number; places: Map<string, number> }>();
  for (const t of merchantSpend) {
    for (const tag of tagOf.get(t.merchantRaw) ?? []) {
      const s = sig.get(tag) ?? { count: 0, ore: 0, places: new Map() };
      s.count++;
      s.ore -= t.amountOre;
      s.places.set(t.merchantRaw, (s.places.get(t.merchantRaw) ?? 0) + 1);
      sig.set(tag, s);
    }
  }
  const signature: SignatureStat[] = [...sig.entries()]
    .map(([tag, s]) => ({ tag, count: s.count, ore: s.ore, topPlace: [...s.places.entries()].sort((a, b) => b[1] - a[1])[0][0] }))
    .sort((a, b) => b.count - a.count);

  // Records
  const cardSorted = [...cardOnly].sort((a, b) => a.amountOre - b.amountOre);
  const big = cardSorted[0];
  const small = cardSorted[cardSorted.length - 1];
  const round = cardOnly.filter((t) => Math.abs(t.amountOre) % 10000 === 0).length;
  const refunds = txns.filter((t) => t.kind === "refund");

  const monthlySpend = fullMonths.map((m) => m.spentOre);
  const meanMonthly = sum(monthlySpend) / Math.max(1, monthlySpend.length);
  const sd = Math.sqrt(sum(monthlySpend.map((x) => (x - meanMonthly) ** 2)) / Math.max(1, monthlySpend.length));

  const features: Record<string, number> = {
    volatility: +(sd / Math.max(1, meanMonthly)).toFixed(3),
    weekendShare: +(weekendOre / Math.max(1, spentOre)).toFixed(3),
    swishPerWeek: +((swishAll.length / periodDays) * 7).toFixed(2),
    subLoadPct: +((sum(subs.map((s) => s.monthlyOre)) * 12) / Math.max(1, spentOre) * 100).toFixed(1),
    lateNightSwish: lateNightCount,
    cardPerDay: +(cardOnly.length / periodDays).toFixed(2),
    merchantDiversity: byMerchant.size,
  };
  for (const c of categories) features[`share_${c.bucket}`] = +c.share.toFixed(3);

  return {
    version: 1,
    period: { ...ds.period, days: periodDays },
    counts: { txns: txns.length, spendTxns: spend.length, accounts: ds.accounts.length },
    money: {
      spentOre,
      incomeOre,
      netOre: incomeOre - spentOre,
      savedOre,
      savingsRatePct: incomeOre ? Math.round((savedOre / incomeOre) * 1000) / 10 : 0,
      monthly,
      worstMonth: { month: worst.month, spentOre: worst.spentOre },
      calmestMonth: { month: calmest.month, spentOre: calmest.spentOre },
      lowestBalance,
      balanceSeries,
      avgPerDayOre: Math.round(spentOre / periodDays),
    },
    payday: {
      avgDaysTo50: perMonth.length ? Math.round((sum(perMonth.map((p) => p.days)) / perMonth.length) * 10) / 10 : null,
      perMonth,
      first72hOre: first72.length ? Math.round(sum(first72) / first72.length) : null,
      salaryCount: salaries.length,
    },
    merchants: {
      topBySpend,
      topByCount,
      uniqueCount: byMerchant.size,
      oneHitWonders: [...byMerchant.values()].filter((m) => m.count === 1).length,
      first: firstCard ? { date: firstCard.date, name: firstCard.merchantRaw, ore: -firstCard.amountOre } : null,
      last: lastCard ? { date: lastCard.date, name: lastCard.merchantRaw, ore: -lastCard.amountOre } : null,
      loyalty,
      regularWeeks: topByCount[0] ? [...new Set((byMerchant.get(topByCount[0].name)?.dates ?? []).map((d) => isoWeekKey(d) % 100))].sort((a, b) => a - b) : [],
    },
    categories,
    calendar: {
      daily,
      weekdayAvgOre,
      topWeekday,
      busiestDay: busiest,
      noSpendStreak: bestStreak,
      weekendSharePct: Math.round((weekendOre / Math.max(1, spentOre)) * 100),
    },
    swish: {
      sentCount: swishOut.length,
      sentOre: -sum(swishOut.map((t) => t.amountOre)),
      receivedCount: swishIn.length,
      receivedOre: sum(swishIn.map((t) => t.amountOre)),
      partners,
      biggest: biggestSwish ? { ore: -biggestSwish.amountOre, alias: aliasOf(biggestSwish.swish?.name), message: biggestSwish.swish?.message, date: biggestSwish.date } : null,
      emojiTop: [...emojiCounts.entries()].map(([emoji, count]) => ({ emoji, count })).sort((a, b) => b.count - a.count).slice(0, 8),
      wordTop: [...wordCounts.entries()].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count).slice(0, 12),
      lateNightCount,
      enrichedPct: swishAll.length ? Math.round((swishAll.filter((t) => t.swish?.name).length / swishAll.length) * 100) : 0,
    },
    subscriptions: { list: subs, totalYearlyOre: sum(subs.map((s) => s.yearlyOre)), totalMonthlyOre: sum(subs.map((s) => s.monthlyOre)) },
    signature,
    records: {
      biggest: big ? { name: big.merchantRaw, ore: -big.amountOre, date: big.date } : null,
      smallest: small ? { name: small.merchantRaw, ore: -small.amountOre, date: small.date } : null,
      avgCardOre: cardOnly.length ? Math.round(-sum(cardOnly.map((t) => t.amountOre)) / cardOnly.length) : 0,
      roundNumberPct: cardOnly.length ? Math.round((round / cardOnly.length) * 100) : 0,
      refunds: { count: refunds.length, ore: sum(refunds.map((t) => t.amountOre)) },
    },
    features,
  };
}
