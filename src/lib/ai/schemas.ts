import { z } from "zod";
import { BUCKETS } from "../types";

const SlideCopy = z.object({
  headline: z.string().describe("Max 6 words. Shouty. May contain {statKey} tokens."),
  sub: z.string().describe("One sentence of context. May contain {statKey} tokens."),
  roast: z.string().describe("One short affectionate roast line. May contain {statKey} tokens."),
});
export type SlideCopy = z.infer<typeof SlideCopy>;

const StatPick = z.object({
  statRef: z.string().describe("A key from the stat registry."),
  line: z.string().describe("Short caption, max 10 words."),
});

export const WrappedCopySchema = z.object({
  persona: z.object({
    adjective: z.string().describe("One word, uppercase, e.g. NATTAKTIVA"),
    noun: z.string().describe("One or two words, uppercase, e.g. KAFFEMÄKLAREN"),
    emoji: z.string(),
    tagline: z.string().describe("One sentence explaining the persona with a wink."),
    why: z.array(z.string()).describe("Exactly 3 short reasons, each may contain {statKey} tokens."),
  }),
  flex: StatPick.describe("The stat to brag about (FLEX)."),
  grind: StatPick.describe("The stat that shows the grind or the damage (GRIND)."),
  slides: z.object({
    intro: SlideCopy,
    total: SlideCopy,
    inout: SlideCopy,
    months: SlideCopy,
    payday: SlideCopy,
    category: SlideCopy,
    top5: SlideCopy,
    regular: SlideCopy,
    signature: SlideCopy,
    calendar: SlideCopy,
    swish: SlideCopy,
    subs: SlideCopy,
    records: SlideCopy,
    predictions: SlideCopy,
    summary: SlideCopy,
  }),
  categoryNicknames: z.array(z.object({ bucket: z.enum(BUCKETS), nickname: z.string() })),
  awards: z
    .array(z.object({ title: z.string(), emoji: z.string(), statRef: z.string(), line: z.string() }))
    .describe("Exactly 5 tongue-in-cheek awards."),
  predictions: z.array(z.string()).describe("Exactly 3 predictions for 2027. May contain {statKey} tokens."),
  suspiciousSub: z.string().nullable().describe("Name of the subscription most likely forgotten, or null."),
  shareCaption: z.string().describe("Caption for posting the share card, max 120 chars, no tokens."),
});
export type WrappedCopy = z.infer<typeof WrappedCopySchema>;

export const MerchantFixSchema = z.object({
  merchants: z.array(
    z.object({
      raw: z.string(),
      name: z.string().describe("Clean brand name as Swedes would say it"),
      bucket: z.enum(BUCKETS),
      emoji: z.string(),
    }),
  ),
});
export type MerchantFix = z.infer<typeof MerchantFixSchema>;
