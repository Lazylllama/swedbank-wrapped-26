"use client";

import type { MerchantFix, WrappedCopy } from "./ai/schemas";
import { makeBundle, type WrappedBundle } from "./bundle";
import { DEMO_COPY } from "./demo/fixture-copy";
import { generateDemoDump } from "./demo/generate";
import { parseDump, type RawDump } from "./dump/schema";
import { MERCHANT_RULES } from "./normalize/merchants";
import { normalizeDump } from "./normalize/transaction";
import { UNKNOWN_MERCHANT, buildWrapped, type WrappedStats } from "./stats/build";
import { BUCKETS, type Bucket, type Dataset } from "./types";

export type Step = "parse" | "normalize" | "merchants" | "stats" | "copy" | "done";
export const STEP_LABEL: Record<Step, string> = {
  parse: "Läser dumpen",
  normalize: "Tolkar transaktioner",
  merchants: "Claude städar butiksnamn",
  stats: "Räknar på ditt år",
  copy: "Claude skriver roasten",
  done: "Klart",
};

const KNOWN = new Set(MERCHANT_RULES.map((r) => r.name));

export async function aiAvailable(): Promise<boolean> {
  try {
    const r = await fetch("/api/ai");
    return ((await r.json()) as { available: boolean }).available;
  } catch {
    return false;
  }
}

async function post<T>(body: unknown): Promise<T> {
  const r = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = (await r.json()) as T & { error?: string };
  if (!r.ok) throw new Error(json.error ?? `HTTP ${r.status}`);
  return json;
}

export async function requestCopy(stats: WrappedStats, opts: { lang?: "sv" | "en"; force?: boolean } = {}): Promise<WrappedCopy> {
  const { copy } = await post<{ copy: WrappedCopy }>({ stage: "copy", stats, lang: opts.lang ?? "sv", force: !!opts.force });
  return copy;
}

/** Apply Claude's merchant cleanup to unknown merchants in-place. */
function applyMerchantFix(ds: Dataset, fix: MerchantFix) {
  const map = new Map(fix.merchants.map((m) => [m.raw, m]));
  for (const t of ds.txns) {
    const f = map.get(t.merchantRaw);
    if (!f) continue;
    t.merchantRaw = f.name;
    if ((BUCKETS as readonly string[]).includes(f.bucket)) t.bucket = f.bucket as Bucket;
  }
}

export interface PipelineResult {
  bundle: WrappedBundle;
  dataset: Dataset;
  warnings: string[];
  aiError?: string;
}

export async function runPipeline(
  input: unknown,
  opts: { source: WrappedBundle["source"]; useAI: boolean; lang?: "sv" | "en"; onStep?: (s: Step) => void },
): Promise<PipelineResult> {
  const step = opts.onStep ?? (() => {});
  step("parse");
  const dump: RawDump = parseDump(input);
  step("normalize");
  const dataset = normalizeDump(dump);
  const warnings = [...dataset.warnings];
  if (dataset.txns.length < 20) warnings.push(`Bara ${dataset.txns.length} transaktioner i perioden. Wrapped blir tunn.`);
  warnings.push(...dataQualityWarnings(dataset));

  let aiError: string | undefined;
  if (opts.useAI) {
    const unknown = new Map<string, { raw: string; count: number; bucket: string }>();
    for (const t of dataset.txns) {
      if (t.kind !== "card" || KNOWN.has(t.merchantRaw)) continue;
      const u = unknown.get(t.merchantRaw) ?? { raw: t.merchantRaw, count: 0, bucket: t.bucket };
      u.count++;
      unknown.set(t.merchantRaw, u);
    }
    if (unknown.size) {
      step("merchants");
      try {
        const list = [...unknown.values()].sort((a, b) => b.count - a.count).slice(0, 300);
        applyMerchantFix(dataset, await post<MerchantFix>({ stage: "merchants", merchants: list }));
      } catch (e) {
        aiError = e instanceof Error ? e.message : String(e);
      }
    }
  }

  step("stats");
  const stats = buildWrapped(dataset);

  let copy: WrappedCopy = DEMO_COPY;
  let generatedBy: WrappedBundle["generatedBy"] = "fixture";
  if (opts.useAI && !aiError) {
    step("copy");
    try {
      copy = await requestCopy(stats, { lang: opts.lang });
      generatedBy = "claude";
    } catch (e) {
      aiError = e instanceof Error ? e.message : String(e);
    }
  }
  if (generatedBy !== "claude" && opts.source !== "demo") {
    copy = genericCopy();
    generatedBy = "local";
  }
  step("done");
  return { bundle: makeBundle(stats, copy, { source: opts.source, generatedBy, lang: opts.lang ?? "sv" }), dataset, warnings, aiError };
}

/** Things that make a Wrapped quietly wrong: say them out loud instead. */
export function dataQualityWarnings(ds: Dataset): string[] {
  const out: string[] = [];
  const card = ds.txns.filter((t) => t.kind === "card" && t.amountOre < 0);
  const total = card.reduce((a, t) => a - t.amountOre, 0);
  const unknown = card.filter((t) => t.merchantRaw === UNKNOWN_MERCHANT).reduce((a, t) => a - t.amountOre, 0);
  if (total > 0 && unknown / total > 0.4) out.push(`${Math.round((unknown / total) * 100)} % av kortköpen saknar butiksnamn. Dumpen har ett format vi inte känner igen, skicka en felsökningsfil.`);

  const yearStart = ds.period.from;
  const feb = `${yearStart.slice(0, 4)}-02-01`;
  for (const a of ds.accounts) {
    const rows = ds.txns.filter((t) => t.accountKey === a.key);
    if (rows.length < 10) continue;
    const first = rows.reduce((m, t) => (t.date < m ? t.date : m), rows[0].date);
    if (first > feb) out.push(`${a.name}: datan börjar ${first}. Hämtningen nådde inte hela året, logga in igen för allt.`);
  }
  return out;
}

/** Neutral token-only copy for real data when Claude is unavailable (the demo roast would lie). */
export function genericCopy(): WrappedCopy {
  const s = (headline: string, sub: string, roast = "") => ({ headline, sub, roast });
  return {
    persona: { adjective: "OKÄNDA", noun: "SPENDERAREN", emoji: "🃏", tagline: "Utan Claude får du ingen persona. Bara siffror och mystik.", why: ["{txnCount} transaktioner", "{uniqueMerchants} olika butiker", "Topp-butik: {top1Name}"] },
    flex: { statRef: "saved", line: "Sparat i år" },
    grind: { statRef: "spent", line: "Spenderat i år" },
    slides: {
      intro: s("Ditt 2026 i kronor", "{txnCount} transaktioner senare.", "Lägg till Claude för roasten."),
      total: s("Så mycket gick ut", "Det blir {perDay} om dagen."),
      inout: s("In vs ut", "In kom {income}, ut gick {spent}."),
      months: s("{worstMonth} var dyrast", "{worstMonthSpent} den månaden."),
      payday: s("Lönehelgen", "Halva pengarna borta efter {paydayDays}."),
      category: s("Här tog det vägen", "{cat1} stod för {cat1Share}."),
      top5: s("Dina topp 5", "{top1Name} fick {top1Spent}."),
      regular: s("Stamkunden", "{regularVisits} hos {regularName}."),
      signature: s("Din signaturstil", "Dina vanor, i siffror."),
      calendar: s("Ditt år, dag för dag", "{topWeekday} var dyrast."),
      swish: s("Swish-livet", "{swishSent} ut, {swishReceived} in."),
      subs: s("Prenumerationerna", "{subsCount} st, {subsYearly} om året."),
      records: s("Årets rekord", "Största köpet: {biggest}."),
      predictions: s("Spådomar 2027", "Claude behövs för spådomar."),
      summary: s("Det var ditt 2026", "Dela, jämför, skäms lite."),
    },
    categoryNicknames: [],
    awards: [
      { title: "Flest köp", emoji: "🧾", statRef: "txnCount", line: "Transaktioner totalt" },
      { title: "Största köpet", emoji: "💸", statRef: "biggest", line: "Ajaj." },
      { title: "Swish-flitig", emoji: "📲", statRef: "swishSent", line: "Swishar ut" },
      { title: "Stamkund", emoji: "🏪", statRef: "regularVisits", line: "Besök på samma ställe" },
      { title: "Prenumerant", emoji: "🔁", statRef: "subsYearly", line: "Per år" },
    ],
    predictions: ["Starta med `ant auth login` för riktiga spådomar.", "Du kommer köpa kaffe.", "{top1Name} saknar dig redan."],
    suspiciousSub: null,
    shareCaption: "Mitt bankår 2026, inslaget.",
  };
}

export function demoBundle(): WrappedBundle {
  const ds = normalizeDump(generateDemoDump());
  return makeBundle(buildWrapped(ds), DEMO_COPY, { source: "demo", generatedBy: "fixture", lang: "sv" });
}
