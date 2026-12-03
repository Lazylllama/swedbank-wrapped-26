import type { RawTransaction } from "../dump/schema";
import { parseAmountOre } from "../normalize/amount";
import { SENSITIVE_PARSED_KEYS, rawDescription, rawRowDate } from "../normalize/raw";

/**
 * SwedbankJson issue #47: `engagement/transactions/{id}` stops after ~40
 * rows. The endpoint the app uses today is
 * `engagement/account/{accountId}/transactions?transactionsPerPage=57&page=N`
 * and paging only works with exactly 57 per page. Follow `links.next.uri`
 * until it disappears or the page reaches back past `since`. When a link
 * page comes back empty or broken, the constructed `page=N` URL is tried
 * before giving up.
 */
export const PAGE_SIZE = 57;

export function pageUri(accountId: string, page: number) {
  return `engagement/account/${encodeURIComponent(accountId)}/transactions?transactionsPerPage=${PAGE_SIZE}&page=${page}`;
}
export const firstPageUri = (accountId: string) => pageUri(accountId, 1);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const looksLikeRow = (v: unknown) => isObj(v) && "amount" in v && ("date" in v || "transactionDate" in v || "dateFormatted" in v || "bookedDate" in v);

/**
 * Rows from every array of transaction-shaped objects in the response, so
 * reserved/uncleared lists next to `transactions` are not silently dropped.
 */
export function extractRows(res: unknown): Obj[] {
  if (!isObj(res)) return [];
  const out: Obj[] = [];
  for (const k of ["transactions", "transactionList", "items"]) if (Array.isArray(res[k])) out.push(...(res[k] as Obj[]));
  for (const [k, v] of Object.entries(res)) {
    if (["transactions", "transactionList", "items"].includes(k) || !Array.isArray(v) || !v.length) continue;
    if (v.every(looksLikeRow)) out.push(...(v as Obj[]));
  }
  if (!out.length && isObj(res.data)) return extractRows(res.data);
  return out;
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
  return `${rawRowDate(r)}|${parseAmountOre(r.amount)}|${rawDescription(r)}|${parseAmountOre(r.accountingBalance) ?? ""}`;
}

/**
 * Strip per-session handles (ids and links are worthless after logout) and
 * numbers we never want on disk: phone numbers, card numbers, references.
 */
export function cleanRow(row: Obj): Obj {
  const { id: _id, details: _details, links: _links, ...rest } = row;
  void _id;
  void _details;
  void _links;
  if (Array.isArray(rest.parsedData)) {
    rest.parsedData = (rest.parsedData as unknown[]).filter((e) => !(isObj(e) && typeof e.key === "string" && SENSITIVE_PARSED_KEYS.has(e.key)));
  }
  return rest;
}

/** Path without host or session ids, for the debug log. */
function shortPath(uri: string) {
  return uri.replace(/^https?:\/\/[^/]+/, "").replace(/\/account\/[^/?]+/, "/account/{id}");
}

export interface PageLogEntry {
  page: number;
  path: string;
  rows: number;
  added: number;
  oldest: string | null;
  nextPath: string | null;
  topKeys: string[];
  fallback?: boolean;
  error?: string;
}

export interface PaginateResult {
  rows: Obj[];
  pages: number;
  duplicates: number;
  stoppedBy: "since" | "no-next" | "empty" | "no-new-rows" | "max-pages" | "error";
  error?: string;
  oldest: string | null;
  log: PageLogEntry[];
}

export async function paginateTransactions(
  get: (uri: string) => Promise<unknown>,
  accountId: string,
  opts: { since: string; maxPages?: number; onPage?: (page: number, rows: number, oldest: string | null) => void },
): Promise<PaginateResult> {
  const maxPages = opts.maxPages ?? 80;
  const seen = new Set<string>();
  const rows: Obj[] = [];
  const log: PageLogEntry[] = [];
  let duplicates = 0;
  let page = 0;
  let uri: string | null = firstPageUri(accountId);
  let stoppedBy: PaginateResult["stoppedBy"] = "max-pages";
  let error: string | undefined;
  let oldestAll: string | null = null;

  const load = async (u: string, n: number, fallback: boolean) => {
    const entry: PageLogEntry = { page: n, path: shortPath(u), rows: 0, added: 0, oldest: null, nextPath: null, topKeys: [], fallback: fallback || undefined };
    log.push(entry);
    try {
      const res = await get(u);
      const list = extractRows(res);
      entry.rows = list.length;
      entry.topKeys = isObj(res) ? Object.keys(res).slice(0, 12) : [typeof res];
      const next = nextUri(res);
      entry.nextPath = next ? shortPath(next) : null;
      return { res, list, entry, next };
    } catch (e) {
      entry.error = e instanceof Error ? e.message : String(e);
      return { res: null, list: [] as Obj[], entry, next: null, failed: entry.error };
    }
  };

  while (uri && page < maxPages) {
    page++;
    let r = await load(uri, page, false);
    // Page 2+ empty or broken via the link: try the URL we know the app uses.
    const constructed = pageUri(accountId, page);
    if (!r.list.length && page > 1 && uri !== constructed) r = await load(constructed, page, true);
    if (r.failed && !r.list.length) {
      if (page === 1) throw new Error(r.failed);
      stoppedBy = "error";
      error = r.failed;
      break;
    }
    if (!r.list.length) {
      stoppedBy = "empty";
      break;
    }
    let oldest: string | null = null;
    for (const row of r.list) {
      const d = rawRowDate(row as RawTransaction);
      if (d && (!oldest || d < oldest)) oldest = d;
      const k = rowKey(row);
      if (seen.has(k)) {
        duplicates++;
        continue;
      }
      seen.add(k);
      rows.push(cleanRow(row));
      r.entry.added++;
    }
    r.entry.oldest = oldest;
    if (oldest && (!oldestAll || oldest < oldestAll)) oldestAll = oldest;
    opts.onPage?.(page, rows.length, oldestAll);
    if (oldest && oldest < opts.since) {
      stoppedBy = "since";
      break;
    }
    if (!r.entry.added) {
      stoppedBy = "no-new-rows";
      break;
    }
    // No link but a full page: the next constructed page may still exist.
    uri = r.next ?? (r.list.length >= PAGE_SIZE ? pageUri(accountId, page + 1) : null);
    if (!uri) stoppedBy = "no-next";
  }
  return { rows, pages: page, duplicates, stoppedBy, error, oldest: oldestAll, log };
}
