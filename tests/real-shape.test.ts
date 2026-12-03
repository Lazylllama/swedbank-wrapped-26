import { describe, expect, test } from "bun:test";
import fixture from "./fixtures/new-endpoint-rows.json";
import type { RawDump } from "../src/lib/dump/schema";
import { maskDump } from "../src/lib/dump/mask";
import { cleanDescription, matchMerchant } from "../src/lib/normalize/merchants";
import { normalizeDump } from "../src/lib/normalize/transaction";
import { dataQualityWarnings } from "../src/lib/pipeline";
import { SwedbankClient } from "../src/lib/swedbank/client";
import { cleanRow, paginateTransactions } from "../src/lib/swedbank/paginate";

const dump = {
  format: "swedbank-wrapped-dump",
  version: 1,
  bank: "swedbank",
  fetchedAt: "2026-12-03T00:00:00Z",
  period: { from: "2026-01-01", to: "2026-12-31" },
  accounts: [
    { key: "main", name: "Lönekonto", kind: "transaction" },
    { key: "sav", name: "Sparkonto", kind: "savings" },
  ],
  transactions: { main: fixture.main.map(cleanRow), sav: fixture.savings.map(cleanRow) },
  swishDetails: [],
  meta: {},
} as unknown as RawDump;

const ds = normalizeDump(dump);
const byId = (id: string) => ds.txns.find((t) => t.key === id)!;

describe("issue #47 row shape (text + parsedData)", () => {
  test("reads text, dateFormatted, number amounts and parsed BookedDate", () => {
    const t = byId("T-card-1");
    expect(t.descriptionRaw).toBe("ICA SUPERMARKET");
    expect(t.date).toBe("2026-11-29");
    expect(t.bookedDate).toBe("2026-12-01");
    expect(t.amountOre).toBe(-14250);
    expect(t.sbCategory?.id).toBe("14");
  });

  test("card rows get real merchants, not Okänd", () => {
    expect(byId("T-card-1").merchantRaw).toBe("ICA");
    expect(byId("T-max").merchantRaw).toBe("Max");
    expect(byId("T-mcd").merchantRaw).toBe("McDonald's");
    expect(byId("T-normal").merchantRaw).toBe("Normal");
    expect(byId("T-sumup").merchantRaw).toBe("Kaffebil");
    expect(byId("T-sumup").bucket).toBe("fika"); // from categoryId 202
    expect(ds.txns.some((t) => t.merchantRaw === "Okänd")).toBe(false);
  });

  test("Swish to a company (TransCode 663) is a card purchase, not a friend", () => {
    const t = byId("T-vt");
    expect(t.kind).toBe("card");
    expect(t.merchantRaw).toBe("Västtrafik");
    expect(t.swish).toBeUndefined();
  });

  test("Swish names come from parsedData, title-cased, never phone numbers", () => {
    expect(byId("T-swish-out").kind).toBe("swish_out");
    expect(byId("T-swish-out").swish?.name).toBe("Testa Testsson");
    expect(byId("T-swish-in").kind).toBe("swish_in");
    expect(byId("T-swish-in").swish?.name).toBe("Anna-Karin Öberg");
    expect(byId("T-swish-noname").swish?.name).toBeUndefined();
  });

  test("money in is not a refund: transfers, international payments, cash deposits, interest", () => {
    expect(byId("T-int").kind).toBe("transfer_in");
    expect(byId("S-cdm").kind).toBe("transfer_in");
    expect(byId("S-ranta").kind).toBe("interest");
    expect(ds.txns.filter((t) => t.kind === "refund")).toHaveLength(0);
  });

  test("ÖVF between own accounts pairs across a weekend", () => {
    expect(byId("T-ovf-in").kind).toBe("transfer_own");
    expect(byId("S-ovf-out").kind).toBe("transfer_own");
  });

  test("isOwnAccountTransfer wins when the bank sets it", () => {
    const d2 = { ...dump, transactions: { main: [{ ...fixture.main[0], uniqueTransactionId: "own", isOwnAccountTransfer: true }] } } as unknown as RawDump;
    expect(normalizeDump(d2).txns[0].kind).toBe("transfer_own");
  });

  test("phone, card and reference numbers never survive cleanRow", () => {
    const json = JSON.stringify(dump.transactions);
    for (const k of ["SwishToNumber", "SwishFromNumber", "CardNumber", "ReferenceId", "MatchReservationId"]) expect(json).not.toContain(k);
    expect(json).not.toContain("0700000000");
    expect(json).toContain("SwishToName");
  });

  test("warns when an account only reaches back a few days", () => {
    const w = dataQualityWarnings(ds);
    expect(w.join(" ")).toContain("Lönekonto: datan börjar 2026-11-27");
  });

  test("masked debug export keeps keys, dates and TransCodes, hides names", () => {
    const m = JSON.stringify(maskDump(dump));
    expect(m).toContain("TransCode");
    expect(m).toContain('"value":"256"');
    expect(m).toContain("2026-12-01");
    expect(m).not.toContain("TESTA");
    expect(m).not.toContain("ICA SUPERMARKET");
  });
});

describe("terminal prefixes and store numbers", () => {
  test.each([
    ["SumUp  *KodzNugg", "KodzNugg"],
    ["SumUp **Istvan I", "Istvan I"],
    ["ZETTLE_*Kafe Ett", "Kafe Ett"],
    ["NYX*Maessrestaur", "Maessrestaur"],
    ["Max Burgers 2010", "Max Burgers"],
    ["NORMAL SE0209 S", "NORMAL"],
    ["Lidl Sverige KB", "Lidl Sverige"],
  ])("%s → %s", (raw, clean) => expect(cleanDescription(raw)).toBe(clean));

  test("new rules", () => {
    expect(matchMerchant("FLIX")?.name).toBe("FlixBus");
    expect(matchMerchant("NETFLIX.COM")?.name).toBe("Netflix");
    expect(matchMerchant("STOCKHOLMSMESSAN")?.name).toBe("Stockholmsmässan");
    expect(matchMerchant("DOLLARSTORE BACK")?.name).toBe("Dollarstore");
  });
});

describe("paging fixes", () => {
  test("links like /v5/... resolve under the API root, not the host root", () => {
    expect(SwedbankClient.resolve("/v5/engagement/account/x/transactions?transactionsPerPage=57&page=2")).toBe(
      "https://auth.api.swedbank.se/TDE_DAP_Portal_REST_WEB/api/v5/engagement/account/x/transactions?transactionsPerPage=57&page=2",
    );
  });

  const rows = (from: number, n: number) =>
    Array.from({ length: n }, (_, i) => ({ uniqueTransactionId: `r${from + i}`, text: "ICA", dateFormatted: `2026-${String(12 - Math.floor((from + i) / 57)).padStart(2, "0")}-01T00:00:00.00000`, amount: -1 }));

  test("an empty link page falls back to the constructed page=N url", async () => {
    const calls: string[] = [];
    const get = async (uri: string) => {
      calls.push(uri);
      if (uri.startsWith("/broken")) return { transactions: [] };
      const page = Number(/page=(\d+)/.exec(uri)?.[1]);
      if (page > 3) return { transactions: [] };
      return { transactions: rows((page - 1) * 57, 57), links: { next: { uri: `/broken?page=${page + 1}` } } };
    };
    const r = await paginateTransactions(get, "acc", { since: "2026-01-01" });
    expect(r.rows.length).toBe(57 * 3);
    expect(r.log.filter((e) => e.fallback).length).toBeGreaterThan(0);
    expect(r.stoppedBy).toBe("empty");
    expect(r.oldest).toBe("2026-10-01");
  });

  test("a failure mid-run keeps the rows fetched so far", async () => {
    const get = async (uri: string) => {
      const page = Number(/page=(\d+)/.exec(uri)?.[1]);
      if (page >= 3) throw new Error("oväntat svar (text/html)");
      return { transactions: rows((page - 1) * 57, 57), links: { next: { uri: `engagement/account/acc/transactions?transactionsPerPage=57&page=${page + 1}` } } };
    };
    const r = await paginateTransactions(get, "acc", { since: "2026-01-01" });
    expect(r.stoppedBy).toBe("error");
    expect(r.rows.length).toBe(114);
    expect(r.error).toContain("oväntat svar");
  });

  test("a full page without a next link still tries the next page", async () => {
    const get = async (uri: string) => {
      const page = Number(/page=(\d+)/.exec(uri)?.[1]);
      return { transactions: page <= 2 ? rows((page - 1) * 57, page === 2 ? 20 : 57) : [] };
    };
    const r = await paginateTransactions(get, "acc", { since: "2026-01-01" });
    expect(r.rows.length).toBe(77);
    expect(r.stoppedBy).toBe("no-next");
  });

  test("reserved rows in a sibling array are not dropped", async () => {
    const get = async () => ({ transactions: rows(0, 3), reservedTransactions: [{ text: "PENDING", dateFormatted: "2026-12-02T00:00:00", amount: -5 }] });
    const r = await paginateTransactions(get, "acc", { since: "2026-01-01" });
    expect(r.rows.length).toBe(4);
  });

  test("getJson throws on a non-JSON 200 instead of returning HTML as data", async () => {
    const fake = (async () => new Response("<html>login</html>", { status: 200, headers: { "content-type": "text/html" } })) as unknown as typeof fetch;
    const c = new SwedbankClient({ appID: "a", useragent: "u" }, fake);
    await expect(c.getJson("engagement/overview")).rejects.toThrow("oväntat svar");
  });
});
