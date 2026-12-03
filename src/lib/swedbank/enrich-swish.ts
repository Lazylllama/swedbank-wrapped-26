import type { RawSwishDetail, RawTransaction } from "../dump/schema";
import { parseAmountOre } from "../normalize/amount";
import { rawRowDate } from "../normalize/transaction";
import { extractRows } from "./paginate";

/**
 * The #47 endpoint has no Swish names or messages, and its ids don't work
 * with `engagement/transactions/details/{id}`. So: list the legacy endpoint
 * (recent rows only), fetch details for its Swish rows, and match each back
 * to a new-endpoint row on amount + description + nearest date (±4 days).
 * Best effort and capped; stats work without it.
 */

type Obj = Record<string, unknown>;
const DAY = 86_400_000;

export interface SwishCandidate {
  detailsId: string;
  date: string;
  ore: number;
  description: string;
}

export function legacySwishCandidates(legacyResponses: unknown[]): SwishCandidate[] {
  const out: SwishCandidate[] = [];
  const seen = new Set<string>();
  for (const res of legacyResponses) {
    for (const row of extractRows(res)) {
      const r = row as RawTransaction & { details?: { id?: string } };
      const description = (r.description ?? "").trim();
      if (!/^swish\b/i.test(description)) continue;
      const detailsId = r.details?.id;
      const date = rawRowDate(r);
      const ore = parseAmountOre(r.amount);
      if (!detailsId || !date || ore === null || seen.has(detailsId)) continue;
      seen.add(detailsId);
      out.push({ detailsId, date, ore, description });
    }
  }
  return out;
}

/**
 * Exact description within ±4 days first; if the two endpoints word the
 * row differently, fall back to any Swish row with the same amount ±1 day.
 */
export function matchToRow(c: SwishCandidate, rows: Obj[], taken: Set<Obj>): Obj | null {
  const pass = (strict: boolean) => {
    let best: Obj | null = null;
    let bestGap = Infinity;
    for (const row of rows) {
      if (taken.has(row)) continue;
      const r = row as RawTransaction;
      if (parseAmountOre(r.amount) !== c.ore) continue;
      const desc = (r.description ?? "").trim();
      if (strict ? desc.toLowerCase() !== c.description.toLowerCase() : !/^swish\b/i.test(desc)) continue;
      const d = rawRowDate(r);
      if (!d) continue;
      const gap = Math.abs(Date.parse(d) - Date.parse(c.date)) / DAY;
      if (gap <= (strict ? 4 : 1) && gap < bestGap) {
        best = row;
        bestGap = gap;
      }
    }
    return best;
  };
  return pass(true) ?? pass(false);
}

const oreString = (ore: number) => (ore / 100).toFixed(2).replace(".", ",");

export async function enrichSwish(
  get: (uri: string) => Promise<unknown>,
  account: { id: string; key: string },
  rows: Obj[],
  opts: { maxLegacyPages?: number; maxDetails?: number; delayMs?: number; onProgress?: (done: number, total: number) => void } = {},
): Promise<RawSwishDetail[]> {
  const legacy: unknown[] = [];
  for (let page = 1; page <= (opts.maxLegacyPages ?? 5); page++) {
    let res: unknown;
    try {
      res = await get(`engagement/transactions/${encodeURIComponent(account.id)}?transactionsPerPage=100&page=${page}`);
    } catch {
      break;
    }
    legacy.push(res);
    const more = (res as Obj | null)?.moreTransactionsAvailable;
    if (!more || !extractRows(res).length) break;
  }
  const candidates = legacySwishCandidates(legacy).slice(0, opts.maxDetails ?? 80);
  const taken = new Set<Obj>();
  const out: RawSwishDetail[] = [];
  let done = 0;
  for (const c of candidates) {
    const row = matchToRow(c, rows, taken);
    done++;
    if (!row) continue;
    try {
      const detail = (await get(`engagement/transactions/details/${encodeURIComponent(c.detailsId)}`)) as Obj;
      taken.add(row);
      const r = row as RawTransaction;
      out.push({
        message: typeof detail?.message === "string" ? detail.message : undefined,
        description: typeof detail?.description === "string" ? detail.description : undefined,
        transactionDate: typeof detail?.transactionDate === "string" ? detail.transactionDate : undefined,
        swishTransactionInfo: detail?.swishTransactionInfo as RawSwishDetail["swishTransactionInfo"],
        swishDetails: detail?.swishDetails as RawSwishDetail["swishDetails"],
        match: { accountKey: account.key, date: rawRowDate(r)!, amount: oreString(c.ore), description: (r.description ?? "").trim() },
      });
    } catch {}
    opts.onProgress?.(done, candidates.length);
    if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
  }
  return out;
}
