"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { WrappedExperience } from "@/components/WrappedExperience";
import { useAiAvailable } from "@/components/ui/useAiAvailable";
import { loadBundle, saveBundle, type WrappedBundle } from "@/lib/bundle";
import { useIsClient } from "@/lib/hooks/use-is-client";
import { requestCopy } from "@/lib/pipeline";

export function WrappedClient() {
  const isClient = useIsClient();
  const ai = useAiAvailable();
  const [override, setOverride] = useState<WrappedBundle | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stored = useMemo(() => (isClient ? loadBundle() : null), [isClient]);
  const bundle = override ?? stored;

  if (!isClient) return <div data-palette="ink" className="min-h-dvh bg-bg" />;
  if (!bundle)
    return (
      <main data-palette="tomato" className="grain grid min-h-dvh place-items-center bg-bg p-6 text-fg">
        <div className="max-w-md text-center">
          <h1 className="display text-7xl">Tomt här.</h1>
          <p className="mt-4 font-medium">Ingen Wrapped i den här fliken. Den sparas bara i sessionen, så en ny flik börjar om.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link className="btn" href="/">Starta</Link>
            <Link className="btn btn-ghost" href="/demo">Demo</Link>
          </div>
        </div>
      </main>
    );

  const regenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      const copy = await requestCopy(bundle.stats, { lang: bundle.lang, force: bundle.generatedBy === "claude" });
      const next = { ...bundle, copy, generatedBy: "claude" as const, createdAt: new Date().toISOString() };
      saveBundle(next);
      setOverride(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <WrappedExperience bundle={bundle} onRegenerate={ai ? regenerate : undefined} regenerating={busy} />
      {error && (
        <div role="alert" className="fixed bottom-4 left-1/2 z-[200] w-[min(92vw,480px)] -translate-x-1/2 rounded-2xl border-[3px] border-black bg-white p-4 text-sm font-bold text-black shadow-[6px_6px_0_#000]">
          {error}
          <button className="ml-3 underline" onClick={() => setError(null)}>OK</button>
        </div>
      )}
    </>
  );
}
