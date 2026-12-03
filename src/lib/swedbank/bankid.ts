import type { SwedbankClient } from "./client";

/** Port of src/Auth/MobileBankID.php (QR / other-device flow). */

export async function bankidStart(c: SwedbankClient) {
  const out = await c.post<{ status?: string; autoStartToken?: string }>("identification/bankid/mobile", { bankIdOnSameDevice: false });
  if (out?.status !== "USER_SIGN") throw new Error("Mobilt BankID gick inte att starta. Har du Mobilt BankID aktiverat hos banken?");
  return { autoStartToken: out.autoStartToken };
}

export type BankIdState = "pending" | "complete" | "failed";

const PENDING = new Set(["USER_SIGN", "CLIENT_NOT_STARTED", "OUTSTANDING_TRANSACTION", "STARTED", "NO_CLIENT"]);

export async function bankidVerify(c: SwedbankClient): Promise<{ state: BankIdState; status: string }> {
  const out = await c.get<{ status?: string }>("identification/bankid/mobile/verify");
  const status = out?.status ?? "";
  if (!status) throw new Error("BankID kunde inte verifieras. Sessionen har kanske gått ut.");
  if (status === "COMPLETE") return { state: "complete", status };
  return { state: PENDING.has(status) ? "pending" : "failed", status };
}

/** The animated BankID QR: re-fetch on every poll. */
export function bankidQr(c: SwedbankClient) {
  return c.image("identification/bankid/mobile/image");
}
