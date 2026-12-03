/**
 * A dump you can send to someone for debugging without leaking anything:
 * every string value is masked (letters → x/X, digits → 9) while keys,
 * structure, numbers' shape and `meta` (page logs, stop reasons) stay.
 * parsedData keys and a few enum-ish fields are kept because they are the
 * whole point of a shape report.
 */
const KEEP_VALUE_KEYS = new Set(["key", "kind", "currency", "currencyCode", "format", "bank", "TransCode", "type"]);

function maskString(s: string): string {
  // Dates stay readable: they say how far back paging reached.
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s;
  return s.replace(/\p{Lu}/gu, "X").replace(/\p{Ll}/gu, "x").replace(/\d/g, "9");
}

function maskNumber(n: number): number {
  // Keep sign and magnitude bucket, drop the actual value.
  if (!Number.isFinite(n) || n === 0) return n;
  const mag = 10 ** Math.floor(Math.log10(Math.abs(n)));
  return Math.sign(n) * mag;
}

function walk(v: unknown, parentKey: string, parsedKey: string | null): unknown {
  if (typeof v === "string") {
    if (KEEP_VALUE_KEYS.has(parentKey) || (parentKey === "value" && parsedKey && KEEP_VALUE_KEYS.has(parsedKey))) return v;
    return maskString(v);
  }
  if (typeof v === "number") return parentKey === "amount" || parentKey === "balance" ? maskNumber(v) : v;
  if (Array.isArray(v)) return v.map((x) => walk(x, parentKey, null));
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    const pk = typeof o.key === "string" && "value" in o ? o.key : null;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(o)) out[k] = walk(x, k, pk);
    return out;
  }
  return v;
}

export function maskDump(dump: unknown): unknown {
  if (!dump || typeof dump !== "object") return dump;
  const { meta, ...rest } = dump as Record<string, unknown>;
  return { ...(walk(rest, "", null) as object), meta, masked: true };
}
