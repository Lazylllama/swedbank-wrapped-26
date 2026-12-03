import type { RawTransaction } from "../dump/schema";
import { parseAmountOre } from "../normalize/amount";
import { rawRowDate } from "../normalize/transaction";

/**
 * SwedbankJson issue #47: `engagement/transactions/{id}` stops after ~40
 * rows. The endpoint the app uses today is
 * `engagement/account/{accountId}/transactions?transactionsPerPage=57&page=N`
 * and paging only works with exactly 57 per page. Follow `links.next.uri`
 * until it disappears or the page reaches back past `since`.
 */
export const PAGE_SIZE = 57;

export function firstPageUri(accountId: string) {
  return `engagement/account/${encodeURIComponent(accountId)}/transactions?transactionsPerPage=${PAGE_SIZE}&page=1`;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

export function extractRows(res: unknown): Obj[] {
  if (!isObj(res)) return [];
  for (const k of ["transactions", "transactionList", "items"]) if (Array.isArray(res[k])) return res[k] as Obj[];
  if (isObj(res.data)) return extractRows(res.data);
  return [];
}

export function nextUri(res: unknown): string | null {
  if (!isObj(res) || !isObj(res.links)) return null;
  const next = res.links.next;
  if (isObj(next) && typeof next.uri === "string" && next.uri) return next.uri;
  if (typeof next === "string" && next) return next;
  return null;
}

export function rowKey(row: Obj): string {
  if (typeof row.uniqueTransactionId === "string" && row.uniqueTransactionId) return row.uniqueTransactionId;
  const r = row as RawTransaction;
  return `${rawRowDate(r)}|${parseAmountOre(r.amount)}|${(r.description ?? "").trim()}|${parseAmountOre(r.accountingBalance) ?? ""}`;
}

/** Strip per-session handles: ids and links are worthless after logout. */
export function cleanRow(row: Obj): Obj {
  const { id: _id, details: _details, links: _links, ...rest } = row;
  void _id;
  void _details;
  void _links;
  return rest;
}

export interface PaginateResult {
  rows: Obj[];
  pages: number;
  duplicates: number;
  stoppedBy: "since" | "no-next" | "empty" | "no-new-rows" | "max-pages";
}

export async function paginateTransactions(
  get: (uri: string) => Promise<unknown>,
  accountId: string,
  opts: { since: string; maxPages?: number; onPage?: (page: number, rows: number) => void },
): Promise<PaginateResult> {
  const maxPages = opts.maxPages ?? 80;
  const seen = new Set<string>();
  const rows: Obj[] = [];
  let duplicates = 0;
  let pages = 0;
  let uri: string | null = firstPageUri(accountId);
  let stoppedBy: PaginateResult["stoppedBy"] = "max-pages";

  while (uri && pages < maxPages) {
    const res = await get(uri);
    pages++;
    const list = extractRows(res);
    if (!list.length) {
      stoppedBy = "empty";
      break;
    }
    let added = 0;
    let oldest: string | null = null;
    for (const row of list) {
      const d = rawRowDate(row as RawTransaction);
      if (d && (!oldest || d < oldest)) oldest = d;
      const k = rowKey(row);
      if (seen.has(k)) {
        duplicates++;
        continue;
      }
      seen.add(k);
      rows.push(cleanRow(row));
      added++;
    }
    opts.onPage?.(pages, rows.length);
    if (oldest && oldest < opts.since) {
      stoppedBy = "since";
      break;
    }
    if (!added) {
      stoppedBy = "no-new-rows";
      break;
    }
    uri = nextUri(res);
    if (!uri) stoppedBy = "no-next";
  }
  return { rows, pages, duplicates, stoppedBy };
}
