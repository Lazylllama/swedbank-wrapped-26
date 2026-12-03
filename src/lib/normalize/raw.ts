import type { RawTransaction } from "../dump/schema";

/**
 * The one place that knows how to read a raw row. Swedbank has (at least)
 * two shapes: the legacy `engagement/transactions/{id}` rows (`description`,
 * `transactionDate`, `categorizations`) and the #47 endpoint rows (`text`,
 * `dateFormatted`, number `amount`, `parsedData: [{key, value}]`).
 * Everything else must go through these readers.
 */

/** parsedData entries that must never be stored: phone numbers, card numbers, refs. */
export const SENSITIVE_PARSED_KEYS = new Set(["SwishToNumber", "SwishFromNumber", "CardNumber", "ReferenceId", "MatchReservationId"]);

export function isoDate(v?: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

export function rawParsed(raw: RawTransaction): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of raw.parsedData ?? []) {
    if (e?.key && e.value !== undefined && e.value !== null) out[e.key] = String(e.value);
  }
  return out;
}

const clean = (s?: string) => (s ?? "").replace(/\s+/g, " ").trim();

export function rawDescription(raw: RawTransaction): string {
  return clean(raw.description) || clean(raw.text) || clean(rawParsed(raw).TextSv);
}

/** The "when did you spend" date, used for keys, stats and Swish matching. */
export function rawRowDate(raw: RawTransaction): string | null {
  return isoDate(raw.transactionDate) ?? isoDate(raw.dateFormatted) ?? isoDate(raw.date) ?? isoDate(raw.bookedDate) ?? isoDate(raw.accountingDate) ?? isoDate(rawParsed(raw).BookedDate);
}

export function rawBookedDate(raw: RawTransaction): string | null {
  return isoDate(raw.bookedDate) ?? isoDate(rawParsed(raw).BookedDate) ?? isoDate(raw.accountingDate);
}

export function rawMerchantName(raw: RawTransaction): string | undefined {
  return clean(rawParsed(raw).MerchantName) || undefined;
}

export function rawTransCode(raw: RawTransaction): string | undefined {
  return rawParsed(raw).TransCode || undefined;
}

/** "ANNA-KARIN ÖBERG" → "Anna-Karin Öberg". Mixed-case names are left alone. */
export function prettyPersonName(name: string): string {
  const n = clean(name);
  if (n !== n.toUpperCase()) return n;
  return n.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** Counterparty name for a Swish row: recipient when money went out, payer when it came in. */
export function rawSwishName(raw: RawTransaction, amountOre: number): string | undefined {
  const p = rawParsed(raw);
  const name = clean(amountOre < 0 ? p.SwishToName : p.SwishFromName) || clean(p.SwishToName) || clean(p.SwishFromName);
  return name && !/^\+?\d[\d\s-]+$/.test(name) ? prettyPersonName(name) : undefined;
}

export function rawHasSwishParty(raw: RawTransaction): boolean {
  const p = rawParsed(raw);
  return !!(clean(p.SwishToName) || clean(p.SwishFromName));
}

export function rawCategoryId(raw: RawTransaction): string | undefined {
  const id = raw.categoryId ?? raw.detectedCategories?.[0]?.categoryId;
  return id === undefined || id === null ? undefined : String(id);
}
