"use client";

import { useEffect, useMemo, useState } from "react";
import { WrappedExperience } from "@/components/WrappedExperience";
import type { WrappedBundle } from "@/lib/bundle";
import { useIsClient } from "@/lib/hooks/use-is-client";
import { aiAvailable, demoBundle, requestCopy } from "@/lib/pipeline";

export function DemoClient({ startAt = 0 }: { startAt?: number }) {
  const isClient = useIsClient();
  const [bundle, setBundle] = useState<WrappedBundle | null>(null);
  const [ai, setAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    aiAvailable().then((v) => alive && setAi(v));
    return () => {
      alive = false;
    };
  }, []);

  const demo = useMemo(() => (isClient ? demoBundle() : null), [isClient]);

  if (!demo) return <div data-palette="ember" className="grid min-h-dvh place-items-center bg-bg text-fg"><span className="display text-6xl">26</span></div>;
  const b = bundle ?? demo;

  const regenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      const copy = await requestCopy(b.stats, { force: b.generatedBy === "claude" });
      setBundle({ ...b, copy, generatedBy: "claude", createdAt: new Date().toISOString() });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <WrappedExperience bundle={b} startAt={startAt} onRegenerate={ai ? regenerate : undefined} regenerating={busy} />
      {error && (
        <div role="alert" className="fixed bottom-4 left-1/2 z-[200] w-[min(92vw,480px)] -translate-x-1/2 rounded-2xl border-[3px] border-black bg-white p-4 text-sm font-bold text-black shadow-[6px_6px_0_#000]">
          {error}
          <button className="ml-3 underline" onClick={() => setError(null)}>OK</button>
        </div>
      )}
    </>
  );
}
