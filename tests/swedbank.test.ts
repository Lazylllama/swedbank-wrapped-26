import { describe, expect, test } from "bun:test";
import { redactForClaude, scrub } from "../src/lib/ai/redact";
import { sanitizeCopy } from "../src/lib/ai/sanitize";
import { DEMO_COPY } from "../src/lib/demo/fixture-copy";
import { generateDemoDump } from "../src/lib/demo/generate";
import { normalizeDump } from "../src/lib/normalize/transaction";
import { buildWrapped } from "../src/lib/stats/build";
import { buildStatRefs } from "../src/lib/stats/refs";
import { legacySwishCandidates, matchToRow } from "../src/lib/swedbank/enrich-swish";
import { PAGE_SIZE, firstPageUri, paginateTransactions } from "../src/lib/swedbank/paginate";
import { SwedbankClient } from "../src/lib/swedbank/client";

/** Fake new-endpoint pages: newest first, `count` rows walking back one day per row from Dec 31. */
function fakeApi(total: number, opts: { overlap?: number; noLinks?: boolean; startDate?: string } = {}) {
  const rows = Array.from({ length: total }, (_, i) => {
    const d = new Date(Date.parse(opts.startDate ?? "2026-12-31") - Math.floor(i / 3) * 86_400_000).toISOString().slice(0, 10);
    return { uniqueTransactionId: `u${i}`, id: `session-${i}`, transactionDate: d, description: `KÖP ${i}`, amount: `-${i + 1},00`, details: { id: "x" } };
  });
  const calls: string[] = [];
  const get = async (uri: string) => {
    calls.push(uri);
    const page = Number(/page=(\d+)/.exec(uri)?.[1] ?? 1);
    expect(uri).toContain(`transactionsPerPage=${PAGE_SIZE}`);
    const start = (page - 1) * PAGE_SIZE - (page > 1 ? (opts.overlap ?? 0) : 0);
    const slice = rows.slice(Math.max(0, start), start + PAGE_SIZE);
    const hasNext = start + PAGE_SIZE < rows.length;
    return {
      transactions: slice,
      links: hasNext && !opts.noLinks ? { next: { uri: `/TDE_DAP_Portal_REST_WEB/api/v5/engagement/account/acc/transactions?transactionsPerPage=57&page=${page + 1}`, method: "GET" } } : {},
    };
  };
  return { get, calls, rows };
}

describe("issue #47 paginator", () => {
  test("first page uses exactly 57 per page", () => {
    expect(firstPageUri("abc")).toBe("engagement/account/abc/transactions?transactionsPerPage=57&page=1");
  });

  test("follows links.next across many pages until the year is covered", async () => {
    const api = fakeApi(57 * 4 + 10, { startDate: "2026-12-31" }); // ~79 days: stays inside 2026
    const r = await paginateTransactions(api.get, "acc", { since: "2026-01-01" });
    expect(r.pages).toBe(5);
    expect(r.rows.length).toBe(57 * 4 + 10);
    expect(r.stoppedBy).toBe("no-next");
  });

  test("stops once a page reaches back past `since`", async () => {
    const api = fakeApi(57 * 20, { startDate: "2026-02-10" });
    const r = await paginateTransactions(api.get, "acc", { since: "2026-01-01" });
    expect(r.stoppedBy).toBe("since");
    expect(r.pages).toBeLessThan(20);
  });

  test("dedupes rows repeated across page boundaries on uniqueTransactionId", async () => {
    const api = fakeApi(57 * 3, { overlap: 5 });
    const r = await paginateTransactions(api.get, "acc", { since: "2026-01-01" });
    expect(r.duplicates).toBeGreaterThan(0);
    expect(new Set(r.rows.map((x) => x.uniqueTransactionId)).size).toBe(r.rows.length);
  });

  test("strips per-session ids and links from stored rows", async () => {
    const api = fakeApi(10);
    const r = await paginateTransactions(api.get, "acc", { since: "2026-01-01" });
    expect(r.rows[0].id).toBeUndefined();
    expect(r.rows[0].details).toBeUndefined();
    expect(r.rows[0].uniqueTransactionId).toBe("u0");
  });

  test("stops on a page with no new rows instead of looping forever", async () => {
    const get = async () => ({ transactions: [{ uniqueTransactionId: "same", transactionDate: "2026-06-01", amount: "-1,00" }], links: { next: { uri: "engagement/account/acc/transactions?transactionsPerPage=57&page=2" } } });
    const r = await paginateTransactions(get, "acc", { since: "2026-01-01" });
    expect(r.stoppedBy).toBe("no-new-rows");
    expect(r.pages).toBe(2);
  });

  test("resolves relative and absolute link uris", () => {
    expect(SwedbankClient.resolve("engagement/overview")).toBe("https://auth.api.swedbank.se/TDE_DAP_Portal_REST_WEB/api/v5/engagement/overview");
    expect(SwedbankClient.resolve("/TDE_DAP_Portal_REST_WEB/api/v5/x?page=2")).toBe("https://auth.api.swedbank.se/TDE_DAP_Portal_REST_WEB/api/v5/x?page=2");
  });
});

describe("Swish enrichment matching", () => {
  const rows = [
    { transactionDate: "2026-11-02", description: "Swish Alva L", amount: "-250,00" },
    { transactionDate: "2026-11-03", description: "Swish Alva L", amount: "-250,00" },
    { transactionDate: "2026-11-03", description: "ICA NARA", amount: "-250,00" },
  ];
  test("legacy candidates only keep Swish rows with a details id", () => {
    const c = legacySwishCandidates([{ transactions: [{ date: "2026-11-03", description: "Swish Alva L", amount: "-250,00", details: { id: "d1" } }, { date: "2026-11-03", description: "ICA NARA", amount: "-250,00", details: { id: "d2" } }] }]);
    expect(c.map((x) => x.detailsId)).toEqual(["d1"]);
  });
  test("matches nearest date with same amount + description, never twice", () => {
    const taken = new Set<Record<string, unknown>>();
    const cand = { detailsId: "d1", date: "2026-11-03", ore: -25000, description: "Swish Alva L" };
    const m1 = matchToRow(cand, rows, taken)!;
    expect(m1.transactionDate).toBe("2026-11-03");
    taken.add(m1);
    const m2 = matchToRow(cand, rows, taken)!;
    expect(m2.transactionDate).toBe("2026-11-02");
    taken.add(m2);
    expect(matchToRow(cand, rows, taken)).toBeNull();
  });
});

describe("Claude payload redaction", () => {
  const stats = buildWrapped(normalizeDump(generateDemoDump()));
  const refs = buildStatRefs(stats);
  const payload = redactForClaude(stats, refs);
  const json = JSON.stringify(payload);

  test("scrub() removes personnummer, phone and account-like digit runs", () => {
    expect(scrub("Swish 19900101-1234 tack")).not.toContain("1234");
    expect(scrub("ring 070-123 45 67")).toContain("[tel]");
    expect(scrub("konto 8327-9 123 456 789-0")).toContain("[nr]");
  });
  test("no real Swish names, memos or balances leave the machine", () => {
    for (const p of stats.swish.partners) expect(json).not.toContain(p.name);
    expect(json).not.toContain("Festivalbiljett");
    expect(payload.statRegistry).not.toHaveProperty("lowestBalance");
    expect(json).not.toContain("balanceSeries");
  });
  test("amounts in the overview are rounded to 100 kr", () => {
    expect(payload.overview.spentKr % 100).toBe(0);
  });
});

describe("sanitizeCopy", () => {
  const keys = new Set(["spent", "saved", "top1Name"]);
  test("drops unknown tokens, em dashes and bad refs", () => {
    const dirty = structuredClone(DEMO_COPY);
    dirty.slides.total.headline = "Du lade {spent} — {madeUp} kr";
    dirty.flex.statRef = "nope";
    dirty.awards[0].statRef = "nope";
    dirty.suspiciousSub = "Påhittad";
    const out = sanitizeCopy(dirty, keys, ["Gymmet"]);
    expect(out.slides.total.headline).toBe("Du lade {spent} , kr");
    expect(out.flex.statRef).toBe("saved");
    expect(out.awards[0].statRef).toBe("spent");
    expect(out.suspiciousSub).toBeNull();
  });
});
