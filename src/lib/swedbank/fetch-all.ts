import type { RawAccount, RawDump, RawSwishDetail } from "../dump/schema";
import { fnv1a } from "../normalize/transaction";
import type { BankType } from "./appdata";
import type { SwedbankClient } from "./client";
import { enrichSwish } from "./enrich-swish";
import { paginateTransactions } from "./paginate";
import { rawDescription, rawHasSwishParty } from "../normalize/raw";
import type { RawTransaction } from "../dump/schema";

type Obj = Record<string, unknown>;

export type FetchEvent =
  | { type: "step"; label: string }
  | { type: "account"; name: string; kind: RawAccount["kind"] }
  | { type: "page"; account: string; page: number; rows: number; oldest?: string | null }
  | { type: "accountDone"; account: string; pages: number; rows: number; oldest: string | null; stoppedBy: string }
  | { type: "swish"; account: string; done: number; total: number }
  | { type: "warn"; message: string };

const KIND_BY_GROUP: Record<string, RawAccount["kind"]> = {
  transactionAccounts: "transaction",
  savingAccounts: "savings",
  cardAccounts: "card",
  loanAccounts: "loan",
};

/** Persistent, non-identifying account key. The real number never leaves this function. */
function accountKey(a: Obj): string {
  const num = String(a.fullyFormattedNumber ?? a.accountNumber ?? a.name ?? Math.random());
  return `a${fnv1a(`w26|${num}`)}`;
}

/** Port of profileList() + selectProfile(): pick the private profile. */
async function selectProfile(c: SwedbankClient) {
  const out = await c.get<Obj>("profile/");
  const banks = out?.banks as Obj[] | undefined;
  const bank = banks?.[0];
  if (!bank) {
    if (out?.hasSwedbankProfile === false && out?.hasSavingsbankProfile) throw new Error("Du är inte kund i Swedbank. Välj Sparbanken istället.");
    if (out?.hasSwedbankProfile && out?.hasSavingsbankProfile === false) throw new Error("Du är inte kund i Sparbanken. Välj Swedbank istället.");
    throw new Error("Profilen har inga bankkonton.");
  }
  const priv = bank.privateProfile as Obj | Obj[] | undefined;
  const id = (Array.isArray(priv) ? priv[0]?.id : priv?.id) as string | undefined;
  if (!id) throw new Error("Hittade ingen privatprofil.");
  await c.post(`profile/${id}`);
}

export async function fetchEverything(
  c: SwedbankClient,
  opts: { bank: BankType; from: string; to: string; onEvent: (e: FetchEvent) => void },
): Promise<RawDump> {
  const emit = opts.onEvent;
  const get = (uri: string) => c.getJson(uri);

  emit({ type: "step", label: "Väljer profil" });
  await selectProfile(c);

  emit({ type: "step", label: "Hämtar konton" });
  const overview = await c.get<Obj>("engagement/overview");
  const accounts: RawAccount[] = [];
  const sessionIds = new Map<string, string>();
  for (const [group, kind] of Object.entries(KIND_BY_GROUP)) {
    for (const a of (overview?.[group] as Obj[] | undefined) ?? []) {
      const key = accountKey(a);
      if (sessionIds.has(key)) continue;
      sessionIds.set(key, String(a.id ?? ""));
      accounts.push({
        key,
        name: typeof a.name === "string" ? a.name : undefined,
        originalName: typeof a.originalName === "string" ? a.originalName : undefined,
        kind,
        currency: typeof a.currency === "string" ? a.currency : undefined,
        balance: a.balance as RawAccount["balance"],
      });
      emit({ type: "account", name: String(a.name ?? kind), kind });
    }
  }
  if (!accounts.length) throw new Error("Inga konton hittades i engagement/overview.");

  const transactions: Record<string, Obj[]> = {};
  const swishDetails: RawSwishDetail[] = [];
  const meta: Record<string, unknown> = { pages: {}, duplicates: {}, stoppedBy: {}, oldest: {}, pageLog: {}, errors: {} };

  for (const acc of accounts) {
    if (acc.kind !== "transaction" && acc.kind !== "savings") continue; // card/loan use other endpoints
    const id = sessionIds.get(acc.key);
    if (!id) continue;
    const label = acc.name ?? acc.kind;
    emit({ type: "step", label: `Transaktioner: ${label}` });
    try {
      const r = await paginateTransactions(get, id, {
        since: opts.from,
        onPage: (page, rows, oldest) => emit({ type: "page", account: label, page, rows, oldest }),
      });
      transactions[acc.key] = r.rows;
      (meta.pages as Obj)[acc.key] = r.pages;
      (meta.duplicates as Obj)[acc.key] = r.duplicates;
      (meta.stoppedBy as Obj)[acc.key] = r.stoppedBy;
      (meta.oldest as Obj)[acc.key] = r.oldest;
      (meta.pageLog as Obj)[acc.key] = r.log;
      if (r.error) (meta.errors as Obj)[acc.key] = r.error;
      emit({ type: "accountDone", account: label, pages: r.pages, rows: r.rows.length, oldest: r.oldest, stoppedBy: r.stoppedBy });
      if (r.stoppedBy === "max-pages") emit({ type: "warn", message: `${label}: slutade efter ${r.pages} sidor, äldsta raderna kan saknas.` });
      if (r.stoppedBy === "error") emit({ type: "warn", message: `${label}: sida ${r.pages} gick inte att hämta (${r.error}). Behåller ${r.rows.length} rader.` });
      if (r.stoppedBy !== "since" && r.oldest && r.oldest > opts.from && r.rows.length >= 57)
        emit({ type: "warn", message: `${label}: nådde bara tillbaka till ${r.oldest}.` });
    } catch (e) {
      emit({ type: "warn", message: `${label}: ${e instanceof Error ? e.message : String(e)}` });
      transactions[acc.key] = [];
      continue;
    }
    // The new endpoint usually carries Swish names in parsedData; only hit the legacy endpoint for rows without one.
    const needsSwish = transactions[acc.key].some((t) => /^swish\b/i.test(rawDescription(t as RawTransaction)) && !rawHasSwishParty(t as RawTransaction));
    if (acc.kind === "transaction" && needsSwish) {
      emit({ type: "step", label: `Swish-detaljer: ${label}` });
      try {
        const found = await enrichSwish(get, { id, key: acc.key }, transactions[acc.key], {
          delayMs: 120,
          onProgress: (done, total) => emit({ type: "swish", account: label, done, total }),
        });
        swishDetails.push(...found);
      } catch (e) {
        emit({ type: "warn", message: `Swish-detaljer misslyckades: ${e instanceof Error ? e.message : String(e)}` });
      }
    }
  }
  meta.swishEnriched = swishDetails.length;

  return {
    format: "swedbank-wrapped-dump",
    version: 1,
    bank: opts.bank,
    fetchedAt: new Date().toISOString(),
    period: { from: opts.from, to: opts.to },
    accounts,
    transactions: transactions as RawDump["transactions"],
    swishDetails,
    meta,
  };
}
