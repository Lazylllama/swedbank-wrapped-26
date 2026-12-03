import type { RawDump, RawSwishDetail, RawTransaction } from "../dump/schema";

/**
 * Seeded generator for a realistic Swedish 2026 in the raw Swedbank shape,
 * so /demo exercises the exact same normalise → stats → AI pipeline as a
 * real dump. Persona: early-20s dev in Stockholm with a part-time job,
 * too many subscriptions and a Pressbyrån habit.
 */

export const DEMO_TODAY = "2026-12-03";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Gen {
  r: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(arr: readonly T[]) => T;
  chance: (p: number) => boolean;
}

function makeGen(seed: number): Gen {
  const r = mulberry32(seed);
  return {
    r,
    int: (min, max) => Math.floor(r() * (max - min + 1)) + min,
    pick: (arr) => arr[Math.floor(r() * arr.length)],
    chance: (p) => r() < p,
  };
}

/** Swedbank-style amount string: "-1 759,94" */
export function sbAmount(ore: number): string {
  const neg = ore < 0;
  const abs = Math.abs(ore);
  const kr = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const dec = (abs % 100).toString().padStart(2, "0");
  return `${neg ? "-" : ""}${kr},${dec}`;
}

const pad = (n: number) => n.toString().padStart(2, "0");
const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

function nextBankDay(d: Date): Date {
  let x = addDays(d, 1);
  while (x.getUTCDay() === 0 || x.getUTCDay() === 6) x = addDays(x, 1);
  return x;
}

function payday(year: number, month: number): Date {
  // 25th, or the Friday before if it lands on a weekend.
  let d = new Date(Date.UTC(year, month, 25));
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d = addDays(d, -1);
  return d;
}

const FRIENDS = ["Alva Lindqvist", "Hugo Berg", "Elsa Nyström", "Omar Haddad", "Wilma Ek", "Leo Sjöberg", "Saga Holm", "Noah Karlsson"] as const;
const SWISH_MEMOS_OUT = ["🍕", "Pizza fredag", "Öl 🍻", "Bensin", "Konsert 🎟️", "Taxi hem 🚕", "Present till Saga 🎁", "Sushi", "Biljett", "Kebab 🥙", "lån tack", "Padel 🎾", "Bowling", "Hyra del"] as const;
const SWISH_MEMOS_IN = ["Tack för lånet", "Pizza", "Taxi", "🍻", "Biljett", "Skuld", "Mat", "♥️"] as const;

interface Draft {
  date: Date;
  ore: number;
  desc: string;
  cat?: { name: string; group: string };
  account: "privat" | "spar";
  swish?: { name: string; message: string; time: string; dir: "in" | "out" };
}

export function generateDemoDump(seed = 2026): RawDump {
  const g = makeGen(seed);
  const drafts: Draft[] = [];
  const start = new Date(Date.UTC(2026, 0, 1));
  const end = new Date(`${DEMO_TODAY}T00:00:00Z`);

  const add = (d: Draft) => drafts.push(d);
  const card = (date: Date, kr: number, desc: string, cat?: Draft["cat"]) =>
    add({ date, ore: -Math.round(kr * 100), desc, cat, account: "privat" });

  const FOOD = { name: "Livsmedel", group: "ID_FOOD" };
  const REST = { name: "Restaurang, café", group: "ID_RESTAURANT" };
  const LEIS = { name: "TV, streaming, musik", group: "ID_LEISURE" };
  const TRAN = { name: "Kollektivtrafik", group: "ID_TRANSPORT" };
  const HOME = { name: "Hyra", group: "ID_ACCOMMODATION" };
  const SHOP = { name: "Kläder & skor", group: "ID_SHOPPING" };

  // Monthly fixed stuff
  for (let m = 0; m < 12; m++) {
    const first = new Date(Date.UTC(2026, m, 1));
    if (first > end) break;
    const pd = payday(2026, m);
    if (pd <= end) {
      add({ date: pd, ore: 2950000 + (m === 5 ? 600000 : 0) + (m >= 8 ? 150000 : 0), desc: "LÖN KODFABRIKEN AB", account: "privat" });
      add({ date: pd, ore: -300000, desc: "Överföring Sparkonto", account: "privat" });
      add({ date: pd, ore: 300000, desc: "Överföring från Privatkonto", account: "spar" });
      const rent = addDays(pd, 2);
      if (rent <= end) add({ date: rent, ore: -745000, desc: "AG HYRA HEIMSTADEN", cat: HOME, account: "privat" });
    }
    const d = (day: number) => new Date(Date.UTC(2026, m, day));
    const within = (x: Date) => x <= end;
    if (within(d(1))) card(d(1), 1050, "SL APP 30-DAGARSBILJETT", TRAN);
    if (within(d(3))) card(d(3), 129, "SPOTIFY P2F8A1B2C3", LEIS);
    if (within(d(12))) card(d(12), 149, "NETFLIX.COM", LEIS);
    if (within(d(17)) && m >= 2) card(d(17), 109, "HBO MAX", LEIS);
    if (within(d(9))) card(d(9), 230.5, "CLAUDE.AI SUBSCRIPTION", LEIS);
    if (within(d(28))) add({ date: d(28), ore: -54900, desc: "AG SATS SVERIGE AB", account: "privat" });
    if (within(d(20))) add({ date: d(20), ore: -39900, desc: "AG TELIA SVERIGE AB", account: "privat" });
    if (within(d(22))) add({ date: d(22), ore: -Math.round((m < 3 || m > 9 ? g.int(420, 690) : g.int(160, 290)) * 100), desc: "AG TIBBER AB", account: "privat" });
    if (within(d(1))) add({ date: d(1), ore: -2500, desc: "Kortavgift", account: "privat" });
  }

  // Day by day habits
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const wd = d.getUTCDay(); // 0 sun .. 6 sat
    const month = d.getUTCMonth();
    const onTrip = month === 6 && d.getUTCDate() >= 8 && d.getUTCDate() <= 15; // Barcelona
    const weekday = wd >= 1 && wd <= 5;
    // Sick week in February: nothing but bills.
    if (month === 1 && d.getUTCDate() >= 9 && d.getUTCDate() <= 15) continue;
    // Lönehelgen: the three days after payday go off the rails.
    const pd = payday(2026, month);
    const sincePay = Math.round((d.getTime() - pd.getTime()) / 86400000);
    if (sincePay >= 0 && sincePay <= 2) {
      if (g.chance(0.6)) card(d, g.int(249, 690), "SYSTEMBOLAGET ODENGATAN", FOOD);
      if (g.chance(0.7)) card(d, g.int(259, 459), g.pick(["FOODORA AB", "WOLT SWEDEN"]), REST);
      if (g.chance(0.45)) card(d, g.int(399, 1499), g.pick(["H&M SVEAVAGEN", "ZALANDO SE", "WEBHALLEN STOCKHOLM", "STEAMPOWERED.COM"]), SHOP);
      if (g.chance(0.5)) card(d, g.int(320, 890), g.pick(["BAR CENTRAL STHLM", "TAVERNA BRILLO", "STUREHOF"]), REST);
    }

    if (onTrip) {
      if (g.chance(0.9)) card(d, g.int(140, 520), g.pick(["RESTAURANTE LA PEPITA BARCELONA", "BAR CAÑETE BARCELONA", "MERCAT BOQUERIA", "TAPAS 24 BARCELONA"]), REST);
      if (g.chance(0.5)) card(d, g.int(25, 90), "METRO TMB BARCELONA", TRAN);
      continue;
    }

    if (weekday && g.chance(0.62)) card(d, g.int(35, 62), g.pick(["PRESSBYRAN T-CENTRALEN", "PRESSBYRAN ODENPLAN", "7-ELEVEN SVEAVAGEN"]), REST);
    if (g.chance(0.16)) card(d, g.int(55, 98), g.pick(["ESPRESSO HOUSE VASAGATAN", "ESPRESSO HOUSE ODENGATAN", "WAYNES COFFEE KUNGSG"]), REST);
    if (g.chance(0.36)) card(d, g.int(48, 420), g.pick(["ICA NARA VASASTAN", "ICA NARA ODENPLAN", "COOP KONSUM ODENGATAN"]), FOOD);
    if (wd === 0 && g.chance(0.85)) card(d, g.int(420, 1180), g.pick(["WILLYS SOLNA", "WILLYS SOLNA", "LIDL SVEAVAGEN"]), FOOD);
    if ((wd === 5 || wd === 6) && g.chance(0.42)) card(d, g.int(159, 489), "SYSTEMBOLAGET ODENGATAN", FOOD);
    if (g.chance(wd === 5 || wd === 0 ? 0.32 : 0.1)) card(d, g.int(189, 389), g.pick(["FOODORA AB", "FOODORA AB", "WOLT SWEDEN"]), REST);
    if (g.chance(0.09)) card(d, g.int(89, 169), g.pick(["MAX HAMBURGARE T-CENTRALEN", "MAX HAMBURGARE ODENPLAN", "MCDONALDS CENTRALEN"]), REST);
    if (g.chance(0.05)) card(d, g.int(95, 460), g.pick(["UBER TRIP", "BOLT.EU"]), TRAN);
    if (g.chance(0.035)) card(d, g.int(149, 899), g.pick(["H&M SVEAVAGEN", "ZALANDO SE", "TEMU.COM", "WEBHALLEN STOCKHOLM", "IKEA KUNGENS KURVA", "CLAS OHLSON"]), SHOP);
    if (g.chance(0.025) || (month === 5 && d.getUTCDate() >= 25 && g.chance(0.4)) || (month === 10 && d.getUTCDate() >= 25 && g.chance(0.35))) {
      card(d, g.int(49, 599), "STEAMPOWERED.COM", undefined);
    }
    if (g.chance(0.018)) card(d, g.int(89, 399), "APOTEKET AB", undefined);
    if (g.chance(0.012)) card(d, g.int(199, 990), "TICKETMASTER SVERIGE", LEIS);

    // Swish life
    if (g.chance(0.11)) {
      const friend = g.r() < 0.45 ? FRIENDS[0] : g.pick(FRIENDS);
      const late = g.chance(0.18);
      const time = late ? `0${g.int(0, 3)}:${pad(g.int(0, 59))}` : `${pad(g.int(10, 23))}:${pad(g.int(0, 59))}`;
      add({ date: d, ore: -g.int(40, 650) * 100, desc: "Swish skickad", account: "privat", swish: { name: friend, message: late ? "Taxi hem 🚕" : g.pick(SWISH_MEMOS_OUT), time, dir: "out" } });
    }
    if (g.chance(0.06)) {
      const friend = g.pick(FRIENDS);
      add({ date: d, ore: g.int(50, 400) * 100, desc: "Swish mottagen", account: "privat", swish: { name: friend, message: g.pick(SWISH_MEMOS_IN), time: `${pad(g.int(9, 23))}:${pad(g.int(0, 59))}`, dir: "in" } });
    }
  }

  // One-offs that make for good slides
  const D = (m: number, day: number) => new Date(Date.UTC(2026, m - 1, day));
  card(D(3, 14), 1789, "RYANAIR DAC", undefined);
  card(D(6, 2), 3420, "AIRBNB * HM4K2", undefined);
  card(D(9, 6), 14990, "INET STOCKHOLM", SHOP); // biggest purchase: GPU
  card(D(4, 1), 3, "ICA NARA VASASTAN", FOOD); // smallest purchase
  add({ date: D(8, 24), ore: -450000, desc: "Swish skickad", account: "privat", swish: { name: "Hugo Berg", message: "Festivalbiljett + boende 🎪", time: "14:02", dir: "out" } });
  add({ date: D(12, 1), ore: -120000, desc: "Swish skickad", account: "privat", swish: { name: "Alva Lindqvist", message: "Julbord 🎄", time: "19:41", dir: "out" } });
  add({ date: D(9, 19), ore: 89900, desc: "ZALANDO SE RETUR", account: "privat" });
  for (const [m, d] of [[2, 28], [5, 30], [8, 31], [11, 30]] as const) add({ date: D(m, d), ore: Math.round(g.int(180, 420) * 100), desc: "Ränta", account: "spar" });
  for (const m of [2, 5, 8, 11]) add({ date: D(m, 14), ore: -Math.round(g.int(350, 1290) * 100), desc: "KLARNA AB", account: "privat" });
  // A chaotic day
  for (const [kr, desc] of [[52, "PRESSBYRAN T-CENTRALEN"], [339, "FOODORA AB"], [129, "MAX HAMBURGARE T-CENTRALEN"], [412, "SYSTEMBOLAGET ODENGATAN"], [89, "7-ELEVEN SVEAVAGEN"], [246, "UBER TRIP"], [64, "PRESSBYRAN ODENPLAN"]] as const) {
    card(D(10, 17), kr, desc, undefined);
  }

  return toRawDump(drafts, g);
}

/** Ids as observed on real rows (see CATEGORY_ID_BUCKET in normalize/merchants.ts); -2 = uncategorised. */
const CATEGORY_ID: Record<string, number> = { ID_FOOD: 14, ID_RESTAURANT: 202, ID_TRANSPORT: 270, ID_SHOPPING: 66 };

function transCode(d: Draft): string {
  if (d.swish) return d.swish.dir === "out" ? "256" : "255";
  if (/^AG\s/.test(d.desc)) return "120";
  if (/^LÖN/.test(d.desc)) return "130";
  if (/^Överföring|^Övf/i.test(d.desc)) return "552";
  if (/avgift/i.test(d.desc)) return "198";
  return "261";
}

/**
 * A row as `engagement/account/{id}/transactions` returns it: `text`,
 * `dateFormatted`, number amount in kronor and `parsedData` key/value pairs.
 * Deterministic (no RNG draws) so the demo numbers stay put.
 */
function newEndpointRow(d: Draft, n: number, uniqueTransactionId: string, date: string, booked: string): RawTransaction {
  const code = transCode(d);
  const parsed: { key: string; value: string }[] = [
    { key: "TextSv", value: d.desc },
    { key: "BookedDate", value: `${booked}T00:00:00` },
    { key: "TransCode", value: code },
  ];
  // About half of real card rows carry a MerchantName; the rest only have terminal text.
  if (code === "261" && n % 2 === 0) parsed.push({ key: "MerchantName", value: d.desc });
  // Most Swish rows name the other party; every 7th doesn't, so legacy enrichment still matters.
  if (d.swish && n % 7 !== 0) parsed.push({ key: d.swish.dir === "out" ? "SwishToName" : "SwishFromName", value: d.swish.name.toUpperCase() });
  const categoryId = d.cat ? CATEGORY_ID[d.cat.group] ?? -2 : -2;
  return {
    uniqueTransactionId,
    reservationId: null,
    accountId: 1000001,
    text: d.desc,
    date: `${date}T00:00:00.00000`,
    dateFormatted: `${date}T00:00:00.00000`,
    timestamp: `${date}T12:00:00.000+01:00`,
    amount: d.ore / 100,
    currency: "SEK",
    isUncleared: false,
    isOwnAccountTransfer: false,
    categoryId,
    detectedCategories: [{ categoryId, score: 0.9 }],
    hasUncertainCategorization: false,
    comments: [],
    tags: [],
    parsedData: parsed,
  } as RawTransaction;
}

function toRawDump(drafts: Draft[], g: Gen): RawDump {
  drafts.sort((a, b) => a.date.getTime() - b.date.getTime());
  const balances = { privat: 4120000, spar: 4500000 };
  const rows: Record<"privat" | "spar", RawTransaction[]> = { privat: [], spar: [] };
  const swishDetails: RawSwishDetail[] = [];
  let n = 0;

  for (const d of drafts) {
    balances[d.account] += d.ore;
    const date = iso(d.date);
    const amount = sbAmount(d.ore);
    const booked = iso(d.date.getUTCDay() === 0 || d.date.getUTCDay() === 6 ? nextBankDay(d.date) : d.date);
    const uniqueTransactionId = `DEMO${(++n).toString(36).toUpperCase().padStart(6, "0")}${Math.floor(g.r() * 1e6).toString(36).toUpperCase()}`;
    // The everyday account uses the #47 endpoint shape (what a real fetch returns today),
    // the savings account the legacy shape, so /demo exercises both readers.
    const row: RawTransaction =
      d.account === "privat"
        ? newEndpointRow(d, n, uniqueTransactionId, date, booked)
        : {
            uniqueTransactionId,
            transactionDate: date,
            bookedDate: booked,
            description: d.desc,
            amount,
            currency: "SEK",
            accountingBalance: { amount: sbAmount(balances[d.account]), currencyCode: "SEK" },
            ...(d.cat ? { categorizations: { categories: [{ name: d.cat.name, group: d.cat.group, amount }] } } : {}),
          };
    rows[d.account].push(row);
    // Swedbank's details endpoint is capped in the real fetcher; simulate ~90% coverage.
    if (d.swish && g.r() < 0.9) {
      swishDetails.push({
        match: { accountKey: "demo-privat", date, amount, description: d.desc },
        message: d.swish.message,
        description: d.desc,
        transactionDate: date,
        swishTransactionInfo: { transactionType: d.swish.dir === "out" ? "SENT" : "RECEIVED" },
        swishDetails: {
          recipientName: d.swish.dir === "out" ? d.swish.name : undefined,
          payersName: d.swish.dir === "in" ? d.swish.name : undefined,
          transactionTime: d.swish.time,
        },
      });
    }
  }

  // The API returns newest first, and issue #47 pagination can repeat rows
  // across page boundaries. Simulate both so the normaliser has to cope.
  const privat = rows.privat.reverse();
  const dupes = [privat[56], privat[57], privat[113]].filter(Boolean);
  const oldRow: RawTransaction = { uniqueTransactionId: "DEMOOLD2025", transactionDate: "2025-12-30", bookedDate: "2025-12-30", description: "ICA NARA VASASTAN", amount: "-212,40", currency: "SEK" };

  return {
    format: "swedbank-wrapped-dump",
    version: 1,
    bank: "swedbank",
    fetchedAt: `${DEMO_TODAY}T09:41:00.000Z`,
    period: { from: "2026-01-01", to: DEMO_TODAY },
    accounts: [
      { key: "demo-privat", name: "Privatkonto", originalName: "Privatkonto", kind: "transaction", currency: "SEK", balance: sbAmount(balances.privat) },
      { key: "demo-spar", name: "Sparkonto", originalName: "e-sparkonto", kind: "savings", currency: "SEK", balance: sbAmount(balances.spar) },
    ],
    transactions: { "demo-privat": [...privat, ...dupes, oldRow], "demo-spar": rows.spar.reverse() },
    swishDetails,
    meta: { generator: "demo", seed: 2026 },
  };
}
