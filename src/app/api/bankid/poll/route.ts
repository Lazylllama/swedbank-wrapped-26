import { bankidVerify } from "@/lib/swedbank/bankid";
import { endSession, getSession } from "@/lib/swedbank/session-store";

export async function GET(req: Request) {
  const s = getSession(req);
  if (!s) return Response.json({ state: "expired" }, { status: 404 });
  if (s.state !== "pending") return Response.json({ state: s.state });
  try {
    const { state, status } = await bankidVerify(s.client);
    s.state = state;
    if (state === "failed") await endSession(s);
    return Response.json({ state, status });
  } catch (e) {
    await endSession(s);
    return Response.json({ state: "failed", error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
