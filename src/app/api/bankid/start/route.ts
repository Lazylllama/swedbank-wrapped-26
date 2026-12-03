import { getAppInfo, type BankType } from "@/lib/swedbank/appdata";
import { bankidStart } from "@/lib/swedbank/bankid";
import { SwedbankApiError, SwedbankClient } from "@/lib/swedbank/client";
import { createSession, endSession, getSession, sessionCookie } from "@/lib/swedbank/session-store";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { bank?: string };
  const bank: BankType = body.bank === "sparbanken" ? "sparbanken" : "swedbank";
  const old = getSession(req);
  if (old) await endSession(old);
  try {
    const client = new SwedbankClient(await getAppInfo(bank));
    await bankidStart(client);
    const s = createSession(bank, client);
    return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(s.id) } });
  } catch (e) {
    const status = e instanceof SwedbankApiError ? 502 : 500;
    const msg = e instanceof Error ? e.message : String(e);
    return Response.json({ error: /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(msg) ? "Kunde inte nå banken. Är du online?" : msg }, { status });
  }
}
