/**
 * Swedbank returns amounts as Swedish formatted strings: "-1 759,94",
 * with normal, no-break (U+00A0) or narrow no-break (U+202F) spaces as
 * thousands separators and a comma as decimal separator. Some v5 fields
 * are objects like { amount: "7 615,90", currencyCode: "SEK" }.
 *
 * Everything is converted to integer öre to avoid float drift.
 */
export function parseAmountOre(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value * 100) : null;
  if (typeof value === "object") {
    const inner = (value as { amount?: unknown }).amount;
    return inner === undefined ? null : parseAmountOre(inner);
  }
  if (typeof value !== "string") return null;

  let s = value.trim().replace(/[\s  ]/g, "").replace(/(SEK|kr)$/i, "");
  // Unicode minus and en dash show up in some exports.
  s = s.replace(/[−–]/g, "-");
  if (!s) return null;

  // "1.234,56" (dots as thousands) or "1234,56"
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
  }
  if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/** Format öre as Swedish kronor, e.g. 175994 -> "1 759,94 kr". */
export function formatKr(ore: number, opts: { decimals?: boolean; sign?: boolean } = {}): string {
  const kr = ore / 100;
  const formatted = new Intl.NumberFormat("sv-SE", {
    minimumFractionDigits: opts.decimals ? 2 : 0,
    maximumFractionDigits: opts.decimals ? 2 : 0,
    signDisplay: opts.sign ? "exceptZero" : "auto",
  }).format(kr);
  return `${formatted}\u00a0kr`;
}

export function formatNumber(n: number, decimals = 0): string {
  return new Intl.NumberFormat("sv-SE", { maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(n);
}
