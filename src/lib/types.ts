export type TxnKind =
  | "card"
  | "swish_in"
  | "swish_out"
  | "transfer_own"
  | "transfer_in"
  | "transfer_out"
  | "salary"
  | "autogiro"
  | "einvoice"
  | "fee"
  | "interest"
  | "refund"
  | "other";

export const BUCKETS = [
  "mat",
  "fika",
  "transport",
  "noje",
  "shopping",
  "boende",
  "resor",
  "halsa",
  "spel",
  "ovrigt",
] as const;
export type Bucket = (typeof BUCKETS)[number];

export const BUCKET_META: Record<Bucket, { label: string; emoji: string; labelEn: string }> = {
  mat: { label: "Mat & livs", labelEn: "Groceries", emoji: "🛒" },
  fika: { label: "Restaurang & fika", labelEn: "Eating out", emoji: "☕" },
  transport: { label: "Transport", labelEn: "Transport", emoji: "🚇" },
  noje: { label: "Nöje & streaming", labelEn: "Fun & streaming", emoji: "🎧" },
  shopping: { label: "Shopping", labelEn: "Shopping", emoji: "🛍️" },
  boende: { label: "Boende & räkningar", labelEn: "Home & bills", emoji: "🏠" },
  resor: { label: "Resor", labelEn: "Travel", emoji: "✈️" },
  halsa: { label: "Hälsa & träning", labelEn: "Health", emoji: "💪" },
  spel: { label: "Spel", labelEn: "Gaming", emoji: "🎮" },
  ovrigt: { label: "Övrigt", labelEn: "Other", emoji: "🌀" },
};

export interface Txn {
  /** Stable key: uniqueTransactionId or a content hash. */
  key: string;
  accountKey: string;
  /** Transaction date YYYY-MM-DD (when it happened). */
  date: string;
  /** Booked/accounting date YYYY-MM-DD. */
  bookedDate: string;
  amountOre: number;
  descriptionRaw: string;
  /** Cleaned merchant/counterpart string, before canonicalisation. */
  merchantRaw: string;
  kind: TxnKind;
  bucket: Bucket;
  sbCategory?: { id?: string; name?: string; group?: string };
  balanceAfterOre?: number;
  swish?: { name?: string; message?: string; time?: string };
}

export interface Account {
  key: string;
  name: string;
  kind: "transaction" | "savings" | "card" | "loan" | "other";
  balanceOre: number | null;
}

export interface Dataset {
  bank: string;
  period: { from: string; to: string };
  accounts: Account[];
  txns: Txn[];
  /** Counts of things we could not interpret, for debugging real dumps. */
  warnings: string[];
}
