import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { COPY_SYSTEM, MERCHANT_SYSTEM } from "./prompt";
import { MerchantFixSchema, WrappedCopySchema, type MerchantFix, type WrappedCopy } from "./schemas";
import type { ClaudePayload } from "./redact";

export const MODEL = "claude-opus-5-5";
const CACHE_DIR = path.join(process.cwd(), ".cache");

let client: Anthropic | null = null;
function getClient() {
  // Zero-arg client: picks up ANTHROPIC_API_KEY or an `ant auth login` profile.
  client ??= new Anthropic();
  return client;
}

async function cached<T>(key: string, force: boolean, fn: () => Promise<T>): Promise<T> {
  const file = path.join(CACHE_DIR, `ai-${key}.json`);
  if (!force) {
    try {
      return JSON.parse(await readFile(file, "utf8")) as T;
    } catch {}
  }
  const out = await fn();
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(file, JSON.stringify(out, null, 2));
  return out;
}

const hash = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 24);

export class RefusalError extends Error {}

export async function generateCopy(payload: ClaudePayload, opts: { lang: "sv" | "en"; force?: boolean }): Promise<WrappedCopy> {
  return cached(`copy-${hash({ payload, lang: opts.lang, v: 1 })}`, !!opts.force, async () => {
    const msg = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "high", format: betaZodOutputFormat(WrappedCopySchema) },
      system: [{ type: "text", text: COPY_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [
        {
          role: "user",
          content: `lang=${opts.lang}${opts.force ? "\nThe person asked for a fresh take: pick a different persona and new jokes than the obvious first choice." : ""}\n\nDATA:\n${JSON.stringify(payload)}`,
        },
      ],
    });
    if (msg.stop_reason === "refusal") throw new RefusalError("Claude avböjde att skriva texterna.");
    if (!msg.parsed_output) throw new Error(`Inget strukturerat svar (stop_reason: ${msg.stop_reason})`);
    return sanitizeCopy(msg.parsed_output, new Set(Object.keys(payload.statRegistry)), payload.subscriptions.map((s) => s.name));
  });
}

export async function fixMerchants(raw: { raw: string; count: number; bucket: string }[], force = false): Promise<MerchantFix> {
  if (!raw.length) return { merchants: [] };
  return cached(`merchants-${hash(raw)}`, force, async () => {
    const msg = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(MerchantFixSchema) },
      system: [{ type: "text", text: MERCHANT_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: JSON.stringify(raw) }],
    });
    if (msg.stop_reason === "refusal") throw new RefusalError("Claude avböjde butiksstädningen.");
    return msg.parsed_output ?? { merchants: [] };
  });
}

const TOKEN_RE = /\{([a-zA-Z0-9_]+)\}/g;

/** Drop tokens that don't exist and refs that don't resolve, so the UI never shows "{oops}". */
export function sanitizeCopy(copy: WrappedCopy, keys: Set<string>, subNames: string[]): WrappedCopy {
  const fix = (s: string) => s.replace(TOKEN_RE, (m, k) => (keys.has(k) ? m : "")).replace(/\s{2,}/g, " ").replace(/—|–/g, ",").trim();
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return fix(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "statRef" ? x : walk(x)]));
    return v;
  };
  const out = walk(copy) as WrappedCopy;
  const firstKey = keys.has("spent") ? "spent" : [...keys][0];
  if (!keys.has(out.flex.statRef)) out.flex.statRef = keys.has("saved") ? "saved" : firstKey;
  if (!keys.has(out.grind.statRef)) out.grind.statRef = firstKey;
  out.awards = out.awards.map((a) => (keys.has(a.statRef) ? a : { ...a, statRef: firstKey }));
  if (out.suspiciousSub && !subNames.includes(out.suspiciousSub)) out.suspiciousSub = null;
  return out;
}
