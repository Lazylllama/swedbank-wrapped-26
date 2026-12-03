import { fetchEverything } from "@/lib/swedbank/fetch-all";
import { endSession, getSession, sessionCookie } from "@/lib/swedbank/session-store";

/**
 * Streams fetch progress as Server-Sent Events, then the raw dump, then logs
 * out of the bank. The dump goes straight to the browser and is never
 * written to disk on the server.
 */
export async function GET(req: Request) {
  const s = getSession(req);
  if (!s || s.state !== "complete") return Response.json({ error: "Inte inloggad med BankID" }, { status: 401 });
  s.state = "fetching";
  const year = new URL(req.url).searchParams.get("year") ?? "2026";
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      try {
        const dump = await fetchEverything(s.client, { bank: s.bank, from, to, onEvent: (e) => send("progress", e) });
        send("dump", dump);
      } catch (e) {
        send("fail", { error: e instanceof Error ? e.message : String(e) });
      } finally {
        await endSession(s);
        send("end", {});
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      "Set-Cookie": sessionCookie("", 0),
    },
  });
}
