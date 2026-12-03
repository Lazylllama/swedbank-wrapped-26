import { z } from "zod";

/**
 * Raw dump format. Everything Swedbank returns is kept as close to the wire
 * shape as possible so the normaliser is the only place that interprets it.
 *
 * Swedbank's v5 shapes are only partially documented (see SwedbankJson
 * docs/response_samples.md and issue #47), so every raw schema is loose:
 * optional fields, unknown keys kept.
 */

const amountLike = z.union([
  z.string(),
  z.number(),
  z.looseObject({ amount: z.union([z.string(), z.number()]).optional(), currencyCode: z.string().optional() }),
]);

export const RawCategory = z.looseObject({
  name: z.string().optional(),
  group: z.string().optional(),
  id: z.string().optional(),
  amount: amountLike.optional(),
});

const RawParsedEntry = z.looseObject({ key: z.string().optional(), value: z.unknown().optional() });

export const RawTransaction = z.looseObject({
  /** Stable id from `engagement/account/{id}/transactions` (issue #47). */
  uniqueTransactionId: z.string().optional(),
  /** Per-session id. Never persist as identity. */
  id: z.string().optional(),
  date: z.string().optional(),
  transactionDate: z.string().optional(),
  bookedDate: z.string().optional(),
  accountingDate: z.string().optional(),
  description: z.string().optional(),
  amount: amountLike.optional(),
  currency: z.string().optional(),
  accountingBalance: amountLike.optional(),
  categorizations: z.looseObject({ categories: z.array(RawCategory).optional() }).optional(),
  expenseControlIncluded: z.string().optional(),

  // Shape of `engagement/account/{id}/transactions` (the #47 endpoint), seen in real dumps:
  /** The description on the new endpoint. */
  text: z.string().optional(),
  dateFormatted: z.string().optional(),
  timestamp: z.string().optional(),
  accountId: z.union([z.string(), z.number()]).optional(),
  /** [{key, value}] with TextSv, BookedDate, TransCode, MerchantName, SwishToName, SwishFromName, ... */
  parsedData: z.array(RawParsedEntry).nullish(),
  categoryId: z.union([z.string(), z.number()]).nullish(),
  detectedCategories: z.array(z.looseObject({ categoryId: z.union([z.string(), z.number()]).optional(), score: z.number().optional() })).nullish(),
  isOwnAccountTransfer: z.boolean().optional(),
  isUncleared: z.boolean().optional(),
});
export type RawTransaction = z.infer<typeof RawTransaction>;

export const RawAccount = z.looseObject({
  /** Our persistent key (hash of fullyFormattedNumber), assigned at fetch/generation time. */
  key: z.string(),
  name: z.string().optional(),
  originalName: z.string().optional(),
  kind: z.enum(["transaction", "savings", "card", "loan", "other"]).default("transaction"),
  currency: z.string().optional(),
  balance: amountLike.optional(),
});
export type RawAccount = z.infer<typeof RawAccount>;

/** Result of `engagement/transactions/details/{id}` matched back to a list row. */
export const RawSwishDetail = z.looseObject({
  match: z.object({ accountKey: z.string(), date: z.string(), amount: z.string(), description: z.string() }),
  message: z.string().optional(),
  description: z.string().optional(),
  transactionDate: z.string().optional(),
  swishTransactionInfo: z.looseObject({ transactionType: z.string().optional() }).optional(),
  swishDetails: z
    .looseObject({
      recipientName: z.string().optional(),
      payersName: z.string().optional(),
      transactionTime: z.string().optional(),
    })
    .optional(),
});
export type RawSwishDetail = z.infer<typeof RawSwishDetail>;

export const RawDump = z.object({
  format: z.literal("swedbank-wrapped-dump"),
  version: z.literal(1),
  bank: z.string().default("swedbank"),
  fetchedAt: z.string(),
  period: z.object({ from: z.string(), to: z.string() }),
  accounts: z.array(RawAccount),
  transactions: z.record(z.string(), z.array(RawTransaction)),
  swishDetails: z.array(RawSwishDetail).default([]),
  portfolio: z.unknown().optional(),
  /** Free-form notes from the fetcher (unknown shapes, page counts). */
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type RawDump = z.infer<typeof RawDump>;

export function parseDump(input: unknown): RawDump {
  return RawDump.parse(input);
}
