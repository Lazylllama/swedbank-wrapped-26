import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AppInfo } from "./client";

/**
 * Swedbank blocks outdated app versions, so appID + useragent are fetched
 * from SwedbankJson's maintained resource file instead of being hardcoded.
 * Cached 24h in .cache/ (gitignored), like AppData.php does.
 */
export const APPDATA_URL = "https://raw.githubusercontent.com/walle89/sbj-resources/master/src/AppData.json";
const CACHE_FILE = path.join(process.cwd(), ".cache", "appdata.json");
const TTL_MS = 24 * 60 * 60 * 1000;

export type BankType = "swedbank" | "sparbanken";
export const BANKS: Record<BankType, string> = { swedbank: "Swedbank", sparbanken: "Sparbanken" };

interface AppDataFile {
  apps: Record<string, AppInfo>;
}

export async function getAppInfo(bank: BankType, fetchImpl: typeof fetch = fetch): Promise<AppInfo> {
  let data: AppDataFile | null = null;
  try {
    const cached = JSON.parse(await readFile(CACHE_FILE, "utf8")) as { fetchedAt: number; data: AppDataFile };
    if (Date.now() - cached.fetchedAt < TTL_MS) data = cached.data;
  } catch {}
  if (!data) {
    const res = await fetchImpl(APPDATA_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`Kunde inte hämta AppData (${res.status}). Försök igen senare.`);
    data = (await res.json()) as AppDataFile;
    if (!data?.apps) throw new Error("Trasig AppData.json");
    await mkdir(path.dirname(CACHE_FILE), { recursive: true });
    await writeFile(CACHE_FILE, JSON.stringify({ fetchedAt: Date.now(), data }));
  }
  const app = data.apps[bank];
  if (!app?.appID || !app.useragent) throw new Error(`AppData saknar ${bank}`);
  return { appID: app.appID, useragent: app.useragent };
}
