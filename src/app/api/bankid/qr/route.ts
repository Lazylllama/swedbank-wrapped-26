import { bankidQr } from "@/lib/swedbank/bankid";
import { getSession } from "@/lib/swedbank/session-store";

export async function GET(req: Request) {
  const s = getSession(req);
  if (!s || s.state !== "pending") return new Response(null, { status: 404 });
  try {
    const png = await bankidQr(s.client);
    return new Response(png as BodyInit, { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
