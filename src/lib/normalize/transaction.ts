import type { RawDump, RawSwishDetail, RawTransaction } from "../dump/schema";
import type { Account, Bucket, Dataset, Txn, TxnKind } from "../types";
import { parseAmountOre } from "./amount";
import { bucketFromSwedbank, cleanDescription, matchMerchant, prettifyMerchant } from "./merchants";

/** FNV-1a 32-bit, hex. Good enough for dedupe keys, not for security. */
export function fnv1a(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function isoDate(v?: string): string | null {
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

const SWISH_RE = /^swish\b/i;

export function classifyKind(desc: string, amountOre: number): TxnKind {
  const d = desc.toUpperCase();
  if (SWISH_RE.test(desc)) return amountOre >= 0 ? "swish_in" : "swish_out";
  if (/\bLÖN\b|\bLON\b|\bSALARY\b|\bLÖNEUTB/.test(d) && amountOre > 0) return "salary";
  if (/\bRÄNTA\b|\bRANTA\b/.test(d)) return "interest";
  if (/\bAVGIFT\b|ÅRSAVGIFT|ARSAVGIFT|\bKORTAVGIFT/.test(d)) return "fee";
  if (/^AG\s|AUTOGIRO|BG\s?AUTOGIRO/.test(d)) return "autogiro";
  if (/E-?FAKTURA|^BG\s|^PG\s|BETALNING BG|BETALNING PG/.test(d)) return "einvoice";
  if (/ÖVERFÖRING|OVERFORING|ÖVF|INSÄTTNING|INSATTNING|EGEN ÖVERF|SPARANDE/.test(d)) {
    return amountOre >= 0 ? "transfer_in" : "transfer_out";
  }
  if (amountOre > 0) return "refund";
  return "card";
}

function swishName(desc: string): string | undefined {
  // "Swish till Anna A", "Swish från ANNA A", "SWISH 0701234567 ANNA"
  const m = /^swish\s+(?:till|från|fran|skickad|mottagen|betalning)?\s*(?:\+?\d[\d\s-]{6,}\s*)?(.*)$/i.exec(desc.trim());
  const name = m?.[1]?.trim();
  return name ? name : undefined;
}

interface NormalizeOptions {
  /** Only keep transactions dated within the period. Default true. */
  clampToPeriod?: boolean;
}

export function normalizeDump(dump: RawDump, opts: NormalizeOptions = {}): Dataset {
  const warnings: string[] = [];
  const clamp = opts.clampToPeriod ?? true;

  const accounts: Account[] = dump.accounts.map((a) => ({
    key: a.key,
    name: a.name ?? a.originalName ?? "Konto",
    kind: a.kind ?? "transaction",
    balanceOre: parseAmountOre(a.balance),
  }));

  const swishIndex = new Map<string, RawSwishDetail>();
  for (const s of dump.swishDetails) {
    const ore = parseAmountOre(s.match.amount);
    swishIndex.set(`${s.match.accountKey}|${s.match.date}|${ore}|${s.match.description}`, s);
  }

  const seen = new Set<string>();
  const txns: Txn[] = [];
  let dupes = 0;
  let unparsable = 0;

  for (const [accountKey, rows] of Object.entries(dump.transactions)) {
    for (const raw of rows) {
      const t = normalizeRow(accountKey, raw, swishIndex);
      if (!t) {
        unparsable++;
        continue;
      }
      if (seen.has(t.key)) {
        dupes++;
        continue;
      }
      seen.add(t.key);
      if (clamp && (t.date < dump.period.from || t.date > dump.period.to)) continue;
      txns.push(t);
    }
  }

  markOwnTransfers(txns);
  detectSalary(txns);

  if (dupes) warnings.push(`${dupes} dubletter borttagna (samma uniqueTransactionId)`);
  if (unparsable) warnings.push(`${unparsable} rader kunde inte tolkas (saknar datum eller belopp)`);

  txns.sort((a, b) => (a.date === b.date ? a.key.localeCompare(b.key) : a.date.localeCompare(b.date)));
  return { bank: dump.bank, period: dump.period, accounts, txns, warnings };
}

/** The "when did you spend" date of a raw row, as used for keys and Swish matching. */
export function rawRowDate(raw: RawTransaction): string | null {
  return isoDate(raw.transactionDate) ?? isoDate(raw.date) ?? isoDate(raw.bookedDate) ?? isoDate(raw.accountingDate);
}

function normalizeRow(accountKey: string, raw: RawTransaction, swishIndex: Map<string, RawSwishDetail>): Txn | null {
  const date = rawRowDate(raw);
  const amountOre = parseAmountOre(raw.amount);
  if (!date || amountOre === null) return null;
  const bookedDate = isoDate(raw.bookedDate) ?? isoDate(raw.accountingDate) ?? date;
  const descriptionRaw = (raw.description ?? "").trim();
  const balanceAfterOre = parseAmountOre(raw.accountingBalance) ?? undefined;

  const key =
    raw.uniqueTransactionId ??
    `h${fnv1a(`${accountKey}|${date}|${amountOre}|${descriptionRaw}|${balanceAfterOre ?? ""}`)}`;

  let kind = classifyKind(descriptionRaw, amountOre);
  const cat = raw.categorizations?.categories?.[0];
  const sbCategory = cat ? { name: cat.name, group: cat.group } : undefined;

  let merchantRaw: string;
  let bucket: Bucket = "ovrigt";
  let swish: Txn["swish"];

  if (kind === "swish_in" || kind === "swish_out") {
    const detail = swishIndex.get(`${accountKey}|${date}|${amountOre}|${descriptionRaw}`);
    const name =
      (kind === "swish_out" ? detail?.swishDetails?.recipientName : detail?.swishDetails?.payersName) ||
      swishName(descriptionRaw);
    swish = { name: name || undefined, message: detail?.message || undefined, time: detail?.swishDetails?.transactionTime };
    merchantRaw = name || "Swish";
  } else {
    const cleaned = cleanDescription(descriptionRaw);
    const rule = matchMerchant(cleaned);
    merchantRaw = rule?.name ?? prettifyMerchant(cleaned || "Okänd");
    bucket = rule?.bucket ?? bucketFromSwedbank(cat?.group, cat?.name) ?? "ovrigt";
    if (rule && kind === "refund" && amountOre > 0) kind = "refund";
    if (rule?.name === "CSN" && amountOre > 0) kind = "transfer_in";
  }

  if (kind === "salary" || kind === "interest" || kind.startsWith("transfer")) bucket = "ovrigt";

  return { key, accountKey, date, bookedDate, amountOre, descriptionRaw, merchantRaw, kind, bucket, sbCategory, balanceAfterOre, swish };
}

/** Pair opposite-signed transfers between own accounts on the same date. */
function markOwnTransfers(txns: Txn[]) {
  const outs = new Map<string, Txn[]>();
  for (const t of txns) {
    if (t.kind === "transfer_out") {
      const k = `${t.date}|${-t.amountOre}`;
      outs.set(k, [...(outs.get(k) ?? []), t]);
    }
  }
  for (const t of txns) {
    if (t.kind !== "transfer_in") continue;
    const list = outs.get(`${t.date}|${t.amountOre}`);
    const match = list?.find((o) => o.accountKey !== t.accountKey && o.kind === "transfer_out");
    if (match) {
      match.kind = "transfer_own";
      t.kind = "transfer_own";
    }
  }
}

/**
 * Employers rarely write "LÖN" in a way we can count on. A positive,
 * non-Swish payer that shows up in 3+ months with ≥ 5 000 kr each time is
 * treated as salary.
 */
function detectSalary(txns: Txn[]) {
  const byPayer = new Map<string, Txn[]>();
  for (const t of txns) {
    if (t.amountOre >= 500000 && (t.kind === "refund" || t.kind === "transfer_in")) {
      byPayer.set(t.merchantRaw, [...(byPayer.get(t.merchantRaw) ?? []), t]);
    }
  }
  for (const list of byPayer.values()) {
    const months = new Set(list.map((t) => t.date.slice(0, 7)));
    if (months.size >= 3) for (const t of list) t.kind = "salary";
  }
}

/** Helpers for stats: "real" spending excludes own transfers and savings moves. */
export function isSpend(t: Txn): boolean {
  return t.amountOre < 0 && (t.kind === "card" || t.kind === "swish_out" || t.kind === "autogiro" || t.kind === "einvoice" || t.kind === "fee");
}
export function isIncome(t: Txn): boolean {
  return t.amountOre > 0 && (t.kind === "salary" || t.kind === "swish_in" || t.kind === "transfer_in" || t.kind === "interest" || t.kind === "refund");
}
