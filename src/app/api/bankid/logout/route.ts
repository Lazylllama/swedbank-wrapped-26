import { endSession, getSession, sessionCookie } from "@/lib/swedbank/session-store";

export async function POST(req: Request) {
  const s = getSession(req);
  if (s) await endSession(s);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie("", 0) } });
}
