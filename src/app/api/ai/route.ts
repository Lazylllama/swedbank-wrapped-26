import Anthropic from "@anthropic-ai/sdk";
import { connection } from "next/server";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { redactForClaude } from "@/lib/ai/redact";
import { RefusalError, fixMerchants, generateCopy } from "@/lib/ai/run";
import type { WrappedStats } from "@/lib/stats/build";
import { buildStatRefs } from "@/lib/stats/refs";

function credentialsLikelyPresent() {
  return !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || existsSync(path.join(os.homedir(), ".config", "anthropic")));
}

export async function GET() {
  await connection(); // checked per request, never prerendered
  return Response.json({ available: credentialsLikelyPresent() });
}

const Body = z.discriminatedUnion("stage", [
  z.object({
    stage: z.literal("copy"),
    stats: z.custom<WrappedStats>((v) => typeof v === "object" && v !== null && (v as WrappedStats).version === 1),
    lang: z.enum(["sv", "en"]).default("sv"),
    force: z.boolean().default(false),
  }),
  z.object({
    stage: z.literal("merchants"),
    merchants: z.array(z.object({ raw: z.string().max(120), count: z.number(), bucket: z.string() })).max(400),
    force: z.boolean().default(false),
  }),
]);

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch (e) {
    return Response.json({ error: "Ogiltig förfrågan", detail: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
  try {
    if (body.stage === "merchants") {
      return Response.json(await fixMerchants(body.merchants, body.force));
    }
    // Redaction happens here, server side, right before anything leaves the machine.
    const payload = redactForClaude(body.stats, buildStatRefs(body.stats));
    const copy = await generateCopy(payload, { lang: body.lang, force: body.force });
    return Response.json({ copy });
  } catch (e) {
    if (e instanceof RefusalError) return Response.json({ error: e.message }, { status: 422 });
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "Saknar Anthropic-inloggning. Kör `ant auth login` eller sätt ANTHROPIC_API_KEY i .env.local." }, { status: 401 });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "Rate limit hos Anthropic, försök igen om en stund." }, { status: 429 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: `Anthropic API-fel (${e.status ?? "?"}): ${e.message}` }, { status: 502 });
    const msg = e instanceof Error ? e.message : String(e);
    if (/credentials|api key|apiKey|authToken/i.test(msg)) return Response.json({ error: "Saknar Anthropic-inloggning. Kör `ant auth login` eller sätt ANTHROPIC_API_KEY i .env.local." }, { status: 401 });
    return Response.json({ error: msg }, { status: 500 });
  }
}
