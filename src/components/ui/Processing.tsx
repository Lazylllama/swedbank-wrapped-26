"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { saveBundle, type WrappedBundle } from "@/lib/bundle";
import { maskDump } from "@/lib/dump/mask";
import { downloadJson } from "@/lib/friend";
import { STEP_LABEL, runPipeline, type Step } from "@/lib/pipeline";
import { Blob } from "../motion/primitives";

const ORDER: Step[] = ["parse", "normalize", "merchants", "stats", "copy", "done"];

/**
 * Full-screen "analyserar" overlay: runs dump → normalise → (Claude) →
 * stats → bundle, then opens the story.
 */
export function Processing({
  dump,
  source,
  useAI,
  lang,
  extraLines = [],
  onCancel,
}: {
  dump: unknown;
  source: WrappedBundle["source"];
  useAI: boolean;
  lang: "sv" | "en";
  extraLines?: string[];
  onCancel: () => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("parse");
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    runPipeline(dump, { source, useAI, lang, onStep: setStep })
      .then((r) => {
        saveBundle(r.bundle);
        const n = [...r.warnings];
        if (r.aiError) n.push(`Claude: ${r.aiError} (kör utan roast)`);
        setNotes(n);
        setTimeout(() => router.push("/wrapped"), n.length ? 2600 : 700);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [dump, source, useAI, lang, router]);

  const steps = ORDER.filter((s) => useAI || (s !== "merchants" && s !== "copy"));
  const at = steps.indexOf(step);

  return (
    <motion.div data-palette="ink" className="grain fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-bg p-6 text-fg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <Blob seed={7} color="var(--accent)" className="-left-[20vw] -top-[10vh] w-[70vw] max-w-[640px] opacity-70" />
      <Blob seed={19} color="var(--accent2)" className="-bottom-[15vh] -right-[15vw] w-[60vw] max-w-[560px] opacity-70" />
      <div className="relative z-10 w-full max-w-md">
        <div className="display mb-6 text-[clamp(56px,16vw,120px)]">{error ? "AJ." : "Analyserar"}</div>
        <ol className="space-y-2">
          {extraLines.map((l, i) => (
            <li key={`x${i}`} className="chunk flex items-center gap-3 text-lg opacity-60">
              <span>✓</span>
              {l}
            </li>
          ))}
          {steps.map((s, i) => (
            <li key={s} className={`chunk flex items-center gap-3 text-lg transition-opacity ${i > at ? "opacity-30" : i < at ? "opacity-60" : ""}`}>
              <span className="inline-grid w-5 place-items-center">{i < at || s === "done" && step === "done" ? "✓" : i === at && !error ? <Spinner /> : "·"}</span>
              {STEP_LABEL[s]}
            </li>
          ))}
        </ol>
        <AnimatePresence>
          {notes.map((n) => (
            <motion.p key={n} className="mt-3 rounded-xl border-2 border-fg/40 p-3 text-sm" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              {n}
            </motion.p>
          ))}
        </AnimatePresence>
        {error && (
          <div className="mt-6 space-y-4">
            <p className="rounded-xl border-[3px] border-accent2 p-4 font-bold">{error}</p>
            <div className="flex flex-wrap items-center gap-4">
              <button className="btn" onClick={onCancel}>
                Tillbaka
              </button>
              {source !== "demo" && (
                <button className="text-sm font-bold underline" onClick={() => downloadJson(maskDump(dump), "wrapped26-felsokning.json")}>
                  Ladda ner felsökningsfil (maskad)
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Spinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-[3px] border-current border-t-transparent" />;
}
