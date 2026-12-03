"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Blob } from "@/components/motion/primitives";
import { Processing } from "@/components/ui/Processing";
import { useAiAvailable } from "@/components/ui/useAiAvailable";
import { maskDump } from "@/lib/dump/mask";
import { downloadJson } from "@/lib/friend";

type Phase = "idle" | "starting" | "qr" | "fetching" | "ready" | "error";
interface Progress {
  type: string;
  label?: string;
  name?: string;
  account?: string;
  page?: number;
  rows?: number;
  done?: number;
  total?: number;
  message?: string;
  oldest?: string | null;
  pages?: number;
  stoppedBy?: string;
}

export function LoginClient() {
  const ai = useAiAvailable();
  const [bank, setBank] = useState<"swedbank" | "sparbanken">("swedbank");
  const [phase, setPhase] = useState<Phase>("idle");
  const [qrTick, setQrTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [pages, setPages] = useState<Record<string, { page: number; rows: number; oldest?: string | null; done?: boolean }>>({});
  const [dump, setDump] = useState<unknown>(null);
  const [go, setGo] = useState(false);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const esRef = useRef<EventSource | null>(null);

  useEffect(
    () => () => {
      if (pollRef.current) clearTimeout(pollRef.current);
      esRef.current?.close();
    },
    [],
  );

  const fail = (msg: string) => {
    setError(msg);
    setPhase("error");
  };

  const startFetch = () => {
    setPhase("fetching");
    const es = new EventSource("/api/fetch?year=2026");
    esRef.current = es;
    es.addEventListener("progress", (ev) => {
      const e = JSON.parse((ev as MessageEvent).data) as Progress;
      if (e.type === "step" && e.label) setLog((l) => [...l, e.label!]);
      if (e.type === "account" && e.name) setLog((l) => [...l, `Hittade konto: ${e.name}`]);
      if (e.type === "warn" && e.message) setLog((l) => [...l, `⚠ ${e.message}`]);
      if (e.type === "page" && e.account) setPages((p) => ({ ...p, [e.account!]: { page: e.page ?? 0, rows: e.rows ?? 0, oldest: e.oldest } }));
      if (e.type === "accountDone" && e.account) setPages((p) => ({ ...p, [e.account!]: { page: e.pages ?? 0, rows: e.rows ?? 0, oldest: e.oldest, done: true } }));
      if (e.type === "swish" && e.account) setLog((l) => [...l.filter((x) => !x.startsWith("Swish-match")), `Swish-match ${e.done}/${e.total}`]);
    });
    es.addEventListener("dump", (ev) => {
      setDump(JSON.parse((ev as MessageEvent).data));
      setPhase("ready");
    });
    es.addEventListener("fail", (ev) => fail((JSON.parse((ev as MessageEvent).data) as { error: string }).error));
    es.addEventListener("end", () => es.close());
    es.onerror = () => {
      es.close();
      setPhase((p) => (p === "fetching" ? "error" : p));
      setError((e) => e ?? "Anslutningen bröts under hämtningen.");
    };
  };

  const poll = async () => {
    try {
      const r = await fetch("/api/bankid/poll", { cache: "no-store" });
      const j = (await r.json()) as { state: string; error?: string; status?: string };
      if (j.state === "pending") {
        setQrTick((t) => t + 1);
        pollRef.current = setTimeout(poll, 2000);
      } else if (j.state === "complete") startFetch();
      else fail(j.error ?? (j.state === "expired" ? "Sessionen gick ut. Försök igen." : `BankID avbröts (${j.status ?? j.state}).`));
    } catch {
      fail("Tappade kontakten med servern.");
    }
  };

  const start = async () => {
    setError(null);
    setLog([]);
    setPages({});
    setPhase("starting");
    try {
      const r = await fetch("/api/bankid/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ bank }) });
      const j = (await r.json()) as { ok?: boolean; error?: string };
      if (!r.ok) return fail(j.error ?? `HTTP ${r.status}`);
      setPhase("qr");
      setQrTick(1);
      pollRef.current = setTimeout(poll, 1500);
    } catch {
      fail("Kunde inte nå servern.");
    }
  };

  const cancel = async () => {
    if (pollRef.current) clearTimeout(pollRef.current);
    esRef.current?.close();
    await fetch("/api/bankid/logout", { method: "POST" }).catch(() => {});
    setPhase("idle");
  };

  return (
    <main data-palette="cobalt" className="grain relative flex min-h-dvh flex-col overflow-hidden bg-bg text-fg">
      <Blob seed={23} color="var(--accent)" className="-bottom-[12vh] -right-[25vw] w-[70vw] max-w-[520px] opacity-90" />
      <header className="relative z-10 flex items-center justify-between px-5 pt-5 sm:px-10">
        <Link href="/" className="chunk text-lg">← Wrapped 26</Link>
      </header>
      <section className="relative z-10 mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-5 py-10 sm:px-10 md:grid-cols-2">
        <div>
          <p className="label mb-3">Steg {phase === "idle" || phase === "starting" ? 1 : phase === "qr" ? 2 : 3} av 3</p>
          <h1 className="display text-[clamp(56px,12vw,120px)]">
            {phase === "qr" ? "Skanna koden" : phase === "fetching" ? "Hämtar ditt år" : phase === "ready" ? "Klart." : phase === "error" ? "Nej." : "Logga in"}
          </h1>
          <p className="mt-4 max-w-md text-lg font-medium">
            {phase === "qr"
              ? "Öppna BankID-appen, tryck på QR-ikonen och skanna. Koden byts hela tiden, det är meningen."
              : phase === "fetching"
                ? "Bläddrar 57 transaktioner i taget (ja, exakt 57, fråga inte) tills vi är tillbaka i januari."
                : phase === "ready"
                  ? "Banksessionen är redan utloggad. Datat finns bara i din webbläsare nu."
                  : "Mobilt BankID med QR-kod. Inget sparas på servern, sessionen loggas ut direkt efter hämtningen."}
          </p>
          {(phase === "idle" || phase === "error") && (
            <div className="mt-8 space-y-4">
              <div className="flex overflow-hidden rounded-full border-[3px] border-fg font-bold" role="radiogroup" aria-label="Bank">
                {(["swedbank", "sparbanken"] as const).map((b) => (
                  <button key={b} role="radio" aria-checked={bank === b} onClick={() => setBank(b)} className={`flex-1 px-5 py-3 ${bank === b ? "bg-fg text-bg" : ""}`}>
                    {b === "swedbank" ? "Swedbank" : "Sparbanken"}
                  </button>
                ))}
              </div>
              <button className="btn w-full !bg-fg text-lg !text-bg" onClick={start}>
                Starta BankID
              </button>
              {error && <p className="rounded-xl border-[3px] border-fg bg-bg p-4 font-bold">{error}</p>}
            </div>
          )}
          {phase === "ready" && (
            <div className="mt-8 grid gap-3">
              <button className="btn !bg-fg text-lg !text-bg" onClick={() => setGo(true)}>
                Visa mitt Wrapped →
              </button>
              <button className="btn btn-ghost" onClick={() => downloadJson(dump, `swedbank-wrapped-2026.dump.json`)}>
                Ladda ner dump (JSON) ↓
              </button>
              <p className="text-xs opacity-80">Dumpen innehåller dina transaktioner i klartext. Spara den privat, dela den inte.</p>
              <button className="text-left text-sm font-bold underline" onClick={() => downloadJson(maskDump(dump), `wrapped26-felsokning.json`)}>
                Ladda ner felsökningsfil (maskad, ok att dela)
              </button>
            </div>
          )}
        </div>

        <div className="flex justify-center">
          <AnimatePresence mode="wait">
            {(phase === "qr" || phase === "starting") && (
              <motion.div key="qr" className="card grid aspect-square w-[min(80vw,340px)] place-items-center bg-white p-6" initial={{ scale: 0.8, rotate: -6, opacity: 0 }} animate={{ scale: 1, rotate: -2, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}>
                {phase === "qr" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/bankid/qr?t=${qrTick}`} alt="BankID QR-kod" className="h-full w-full [image-rendering:pixelated]" />
                ) : (
                  <span className="chunk text-black">Startar…</span>
                )}
              </motion.div>
            )}
            {(phase === "fetching" || phase === "ready") && (
              <motion.div key="log" className="card w-full max-w-md p-5 font-mono text-sm" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                <ul className="space-y-1">
                  {log.map((l, i) => (
                    <li key={i}>› {l}</li>
                  ))}
                  {Object.entries(pages).map(([a, p]) => (
                    <li key={a} className="font-bold">
                      {a}: {p.page} {p.page === 1 ? "sida" : "sidor"}, {p.rows} rader
                      {p.oldest ? `, tillbaka till ${p.oldest}` : ""}
                      {p.done ? " ✓" : "…"}
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
      {phase === "qr" && (
        <div className="relative z-10 px-5 pb-6 sm:px-10">
          <button className="font-bold underline" onClick={cancel}>
            Avbryt
          </button>
        </div>
      )}
      <AnimatePresence>{go && dump !== null && <Processing dump={dump} source="bankid" useAI={ai === true} lang="sv" onCancel={() => setGo(false)} />}</AnimatePresence>
    </main>
  );
}
