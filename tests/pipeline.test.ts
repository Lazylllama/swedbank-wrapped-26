import { describe, expect, test } from "bun:test";
import { parseAmountOre } from "../src/lib/normalize/amount";
import { cleanDescription, matchMerchant } from "../src/lib/normalize/merchants";
import { classifyKind, normalizeDump } from "../src/lib/normalize/transaction";
import { generateDemoDump, sbAmount } from "../src/lib/demo/generate";
import { parseDump } from "../src/lib/dump/schema";
import { buildWrapped } from "../src/lib/stats/build";
import { buildStatRefs } from "../src/lib/stats/refs";

describe("parseAmountOre", () => {
  test.each([
    ["-1 759,94", -175994],
    ["-1 759,94", -175994],
    ["7 615,90", 761590],
    ["0,00", 0],
    ["-122,23", -12223],
    ["−150,44", -15044],
    ["1.234,56", 123456],
    ["12 345", 1234500],
    ["-52,83 SEK", -5283],
  ])("%p", (input, expected) => {
    expect(parseAmountOre(input)).toBe(expected);
  });
  test("objects and numbers", () => {
    expect(parseAmountOre({ amount: "7 615,90", currencyCode: "SEK" })).toBe(761590);
    expect(parseAmountOre(-12.5)).toBe(-1250);
    expect(parseAmountOre("abc")).toBeNull();
    expect(parseAmountOre(undefined)).toBeNull();
  });
  test("round trip with demo formatter", () => {
    for (const ore of [-175994, 3, 100, -1234567890, 0]) expect(parseAmountOre(sbAmount(ore))).toBe(ore);
  });
});

describe("merchant cleanup", () => {
  test("card noise", () => {
    expect(cleanDescription("K*ICA NARA VASA 1234")).toBe("ICA NARA VASA");
    expect(cleanDescription("KORTKÖP 260412 PRESSBYRAN T-CENTRALEN")).toBe("PRESSBYRAN T-CENTRALEN");
    expect(matchMerchant("ICA NARA VASA")?.name).toBe("ICA Nära");
    expect(matchMerchant("HBO MAX")?.name).toBe("Max (HBO)");
    expect(matchMerchant("MAX HAMBURGARE ODENPLAN")?.name).toBe("Max");
    expect(matchMerchant("UBER EATS")?.name).toBe("Uber Eats");
    expect(matchMerchant("UBER TRIP")?.name).toBe("Uber");
  });
  test("kinds", () => {
    expect(classifyKind("Swish skickad", -12000)).toBe("swish_out");
    expect(classifyKind("Swish mottagen", 12000)).toBe("swish_in");
    expect(classifyKind("LÖN ACME AB", 2500000)).toBe("salary");
    expect(classifyKind("AG HYRA HSB", -700000)).toBe("autogiro");
    expect(classifyKind("Kortavgift", -2500)).toBe("fee");
    expect(classifyKind("ZALANDO RETUR", 50000)).toBe("refund");
  });
});

describe("demo pipeline", () => {
  const dump = parseDump(JSON.parse(JSON.stringify(generateDemoDump())));
  const ds = normalizeDump(dump);
  const stats = buildWrapped(ds);

  test("dedupes repeated page rows (issue #47) and clamps to period", () => {
    const keys = new Set(ds.txns.map((t) => t.key));
    expect(keys.size).toBe(ds.txns.length);
    expect(ds.warnings.some((w) => w.includes("dubletter"))).toBe(true);
    expect(ds.txns.every((t) => t.date >= "2026-01-01" && t.date <= "2026-12-03")).toBe(true);
  });

  test("own transfers paired, salary found", () => {
    expect(ds.txns.filter((t) => t.kind === "transfer_own").length).toBeGreaterThan(10);
    expect(stats.payday.salaryCount).toBe(11);
    expect(stats.payday.avgDaysTo50).not.toBeNull();
  });

  test("swish enriched and pseudonymised", () => {
    expect(stats.swish.sentCount).toBeGreaterThan(10);
    expect(stats.swish.partners[0].alias).toBe("Person A");
    expect(stats.swish.partners[0].name).toBe("Alva Lindqvist");
    expect(stats.swish.enrichedPct).toBeGreaterThan(70);
  });

  test("subscriptions", () => {
    const names = stats.subscriptions.list.map((s) => s.name);
    for (const n of ["Spotify", "Netflix", "Claude", "Gymmet", "SL"]) expect(names).toContain(n);
    expect(names).not.toContain("Hyran");
    expect(names).not.toContain("ICA Nära");
  });

  test("records and signature", () => {
    expect(stats.records.biggest?.name).toBe("Inet");
    expect(stats.records.smallest?.ore).toBe(300);
    expect(stats.signature.find((s) => s.tag === "kaffe")!.count).toBeGreaterThan(100);
    expect(stats.calendar.busiestDay?.date).toBe("2026-10-17");
  });

  test("stat refs resolve", () => {
    const refs = buildStatRefs(stats);
    expect(refs.spent.display).toMatch(/kr$/);
    expect(refs.top1Name.value).toBeTruthy();
    expect(Object.keys(refs).length).toBeGreaterThan(40);
  });

  test("print summary", () => {
    const refs = buildStatRefs(stats);
    console.log(Object.entries(refs).map(([k, v]) => `${k}: ${v.display}`).join("\n"));
    console.log("subs", stats.subscriptions.list.map((s) => s.name).join(", "));
    console.log("top", stats.merchants.topBySpend.map((m) => `${m.name} ${m.ore / 100}`).join(", "));
    console.log("cats", stats.categories.map((c) => `${c.bucket} ${Math.round(c.share * 100)}%`).join(", "));
    console.log("payday", JSON.stringify(stats.payday));
    console.log("monthly", stats.money.monthly.map((m) => Math.round(m.spentOre / 100)).join(", "));
  });
});
