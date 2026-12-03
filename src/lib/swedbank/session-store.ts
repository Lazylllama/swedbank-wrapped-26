import "server-only";
import type { BankType } from "./appdata";
import type { SwedbankClient } from "./client";

/**
 * Bank sessions live in this process's memory only, keyed by a random id in
 * an httpOnly cookie. Never persisted. Expire after 10 idle minutes.
 */
export interface BankSession {
  id: string;
  bank: BankType;
  client: SwedbankClient;
  state: "pending" | "complete" | "failed" | "fetching" | "done";
  touched: number;
}

export const SESSION_COOKIE = "w26sid";
const TTL_MS = 10 * 60 * 1000;

const g = globalThis as unknown as { __w26sessions?: Map<string, BankSession> };
const store = (g.__w26sessions ??= new Map());

function sweep() {
  const now = Date.now();
  for (const [id, s] of store) {
    if (now - s.touched > TTL_MS) {
      store.delete(id);
      void s.client.terminate();
    }
  }
}

export function createSession(bank: BankType, client: SwedbankClient): BankSession {
  sweep();
  const s: BankSession = { id: crypto.randomUUID(), bank, client, state: "pending", touched: Date.now() };
  store.set(s.id, s);
  return s;
}

export function readSessionId(req: Request): string | null {
  const m = new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`).exec(req.headers.get("cookie") ?? "");
  return m ? decodeURIComponent(m[1]) : null;
}

export function getSession(req: Request): BankSession | null {
  sweep();
  const id = readSessionId(req);
  const s = id ? store.get(id) : undefined;
  if (!s) return null;
  s.touched = Date.now();
  return s;
}

export async function endSession(s: BankSession) {
  store.delete(s.id);
  await s.client.terminate();
}

export function sessionCookie(id: string, maxAge = 600) {
  return `${SESSION_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`;
}
