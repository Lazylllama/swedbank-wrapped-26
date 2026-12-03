import type { WrappedCopy } from "./schemas";

const TOKEN_RE = /\{([a-zA-Z0-9_]+)\}/g;

/** Drop tokens that don't exist and refs that don't resolve, so the UI never shows "{oops}". */
export function sanitizeCopy(copy: WrappedCopy, keys: Set<string>, subNames: string[]): WrappedCopy {
  const fix = (s: string) => s.replace(TOKEN_RE, (m, k) => (keys.has(k) ? m : "")).replace(/\s{2,}/g, " ").replace(/—|–/g, ",").trim();
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return fix(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "statRef" ? x : walk(x)]));
    return v;
  };
  const out = walk(copy) as WrappedCopy;
  const firstKey = keys.has("spent") ? "spent" : [...keys][0];
  if (!keys.has(out.flex.statRef)) out.flex.statRef = keys.has("saved") ? "saved" : firstKey;
  if (!keys.has(out.grind.statRef)) out.grind.statRef = firstKey;
  out.awards = out.awards.map((a) => (keys.has(a.statRef) ? a : { ...a, statRef: firstKey }));
  if (out.suspiciousSub && !subNames.includes(out.suspiciousSub)) out.suspiciousSub = null;
  return out;
}
