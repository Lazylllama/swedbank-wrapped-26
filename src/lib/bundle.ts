import type { Segment } from "@/components/motion/primitives";
import type { WrappedCopy } from "./ai/schemas";
import type { WrappedStats } from "./stats/build";
import { buildStatRefs, type StatRef } from "./stats/refs";

export interface WrappedBundle {
  stats: WrappedStats;
  refs: Record<string, StatRef>;
  copy: WrappedCopy;
  source: "demo" | "import" | "bankid";
  generatedBy: "fixture" | "claude" | "local";
  lang: "sv" | "en";
  createdAt: string;
}

export function makeBundle(stats: WrappedStats, copy: WrappedCopy, meta: Pick<WrappedBundle, "source" | "generatedBy" | "lang">): WrappedBundle {
  return { stats, refs: buildStatRefs(stats), copy, ...meta, createdAt: new Date().toISOString() };
}

const KEY = "w26-bundle";

export function saveBundle(b: WrappedBundle) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(b));
  } catch {}
}

export function loadBundle(): WrappedBundle | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as WrappedBundle) : null;
  } catch {
    return null;
  }
}

export function clearBundle() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

const TOKEN_RE = /\{([a-zA-Z0-9_]+)\}/g;

/**
 * Turn Claude's copy into display segments. `{statKey}` tokens become hot
 * segments with the locally formatted value; unknown tokens are dropped.
 * Swish pseudonyms ("Person A") are mapped back to real names, since the
 * UI runs on the owner's own machine.
 */
export function renderSegments(text: string, b: Pick<WrappedBundle, "refs" | "stats">, opts: { realNames?: boolean } = {}): Segment[] {
  const realNames = opts.realNames ?? true;
  const aliasMap = new Map(b.stats.swish.partners.map((p) => [p.alias, firstName(p.name)]));
  const unalias = (s: string) => (realNames ? s.replace(/Person [A-Z]\b/g, (m) => aliasMap.get(m) ?? m) : s);

  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    if (m.index! > last) out.push({ text: unalias(text.slice(last, m.index)) });
    const ref = b.refs[m[1]];
    if (ref) out.push({ text: unalias(ref.display), hot: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: unalias(text.slice(last)) });
  // Glue punctuation that followed a token onto it so it doesn't become its own word.
  return out.filter((s) => s.text.length > 0);
}

export function renderText(text: string, b: Pick<WrappedBundle, "refs" | "stats">, opts?: { realNames?: boolean }): string {
  return renderSegments(text, b, opts)
    .map((s) => s.text)
    .join("")
    .replace(/\s+([.,!?:;])/g, "$1");
}

export function firstName(full: string): string {
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
}
