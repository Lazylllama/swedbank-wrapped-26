import { z } from "zod";
import type { WrappedBundle } from "./bundle";
import type { WrappedStats } from "./stats/build";
import { buildStatRefs } from "./stats/refs";

/**
 * What you send to a friend: aggregates + persona only. No transactions,
 * no balances, no Swish names or memo words, no account info.
 */
export interface FriendExport {
  format: "wrapped26-friend";
  version: 1;
  name: string;
  exportedAt: string;
  stats: WrappedStats;
  copy: WrappedBundle["copy"];
}

export function toFriendExport(b: WrappedBundle, name: string): FriendExport {
  const s: WrappedStats = structuredClone(b.stats);
  s.swish.partners = s.swish.partners.map((p) => ({ ...p, name: p.alias }));
  s.swish.wordTop = [];
  s.swish.biggest = s.swish.biggest ? { ...s.swish.biggest, message: undefined } : null;
  s.money.lowestBalance = null;
  s.money.balanceSeries = [];
  return { format: "wrapped26-friend", version: 1, name: name.trim().slice(0, 40) || "Kompis", exportedAt: new Date().toISOString(), stats: s, copy: b.copy };
}

const FriendSchema = z.object({
  format: z.literal("wrapped26-friend"),
  version: z.literal(1),
  name: z.string(),
  exportedAt: z.string(),
  stats: z.custom<WrappedStats>((v) => typeof v === "object" && v !== null && (v as WrappedStats).version === 1),
  copy: z.custom<WrappedBundle["copy"]>((v) => typeof v === "object" && v !== null && "persona" in (v as object)),
});

export function parseFriendExport(input: unknown): FriendExport & { refs: ReturnType<typeof buildStatRefs> } {
  const f = FriendSchema.parse(input) as FriendExport;
  return { ...f, refs: buildStatRefs(f.stats) };
}

export function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const FRIENDS_KEY = "w26-friends";
export function loadFriends(): FriendExport[] {
  try {
    return JSON.parse(localStorage.getItem(FRIENDS_KEY) ?? "[]") as FriendExport[];
  } catch {
    return [];
  }
}
export function saveFriends(list: FriendExport[]) {
  try {
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {}
}
