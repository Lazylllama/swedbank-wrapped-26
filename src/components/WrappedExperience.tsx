"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { saveBundle, type WrappedBundle } from "@/lib/bundle";
import { downloadJson, toFriendExport } from "@/lib/friend";
import { ShareCard, Scaled, exportShareCard, type ShareFormat } from "./share/ShareCard";
import { StoryPlayer } from "./story/StoryPlayer";

export function WrappedExperience({
  bundle,
  startAt,
  onRegenerate,
  regenerating,
}: {
  bundle: WrappedBundle;
  startAt?: number;
  onRegenerate?: () => void;
  regenerating?: boolean;
}) {
  const router = useRouter();
  const [shareOpen, setShareOpen] = useState(false);
  return (
    <>
      <StoryPlayer
        key={bundle.createdAt}
        bundle={bundle}
        startAt={startAt}
        actions={{
          share: () => setShareOpen(true),
          explore: () => {
            saveBundle(bundle);
            router.push("/wrapped/explore");
          },
          compare: () => {
            saveBundle(bundle);
            router.push("/compare");
          },
          exportForFriend: () => {
            const name = window.prompt("Vad ska din kompis se dig som? (bara förnamn)", "") ?? "";
            downloadJson(toFriendExport(bundle, name), `wrapped26-${(name || "jag").toLowerCase().replace(/[^a-zåäö0-9]+/g, "-")}.json`);
          },
          regenerate: onRegenerate,
          canRegenerate: !!onRegenerate,
          regenerating,
        }}
      />
      <AnimatePresence>{shareOpen && <ShareModal bundle={bundle} onClose={() => setShareOpen(false)} />}</AnimatePresence>
    </>
  );
}

export function ShareModal({ bundle, onClose }: { bundle: WrappedBundle; onClose: () => void }) {
  const storyRef = useRef<HTMLDivElement>(null);
  const squareRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<ShareFormat | null>(null);
  const [error, setError] = useState<string | null>(null);

  const download = async (format: ShareFormat) => {
    const node = format === "story" ? storyRef.current : squareRef.current;
    if (!node) return;
    setBusy(format);
    setError(null);
    try {
      await exportShareCard(node, `wrapped26-${format}.png`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kunde inte skapa bilden");
    } finally {
      setBusy(null);
    }
  };

  return (
    <motion.div
      data-palette="ink"
      className="fixed inset-0 z-[100] overflow-y-auto bg-[color-mix(in_oklab,var(--bg)_92%,transparent)] p-4 backdrop-blur"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal
      aria-label="Dela"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-6 py-8">
        <div className="flex items-center justify-between">
          <h2 className="display text-5xl">Dela</h2>
          <button className="btn btn-ghost" onClick={onClose}>
            Stäng ✕
          </button>
        </div>
        <p className="max-w-prose text-sm opacity-80">Bilderna innehåller bara din persona och några sammanställda siffror. Inga kontonummer, saldon eller Swish-namn.</p>
        <div className="grid gap-6 sm:grid-cols-[9fr_16fr]">
          <div className="flex flex-col gap-3">
            <div className="overflow-hidden rounded-2xl border-[3px] border-fg">
              <Scaled width={1080} height={1920}>
                <ShareCard b={bundle} format="story" />
              </Scaled>
            </div>
            <button className="btn btn-accent" onClick={() => download("story")} disabled={!!busy}>
              {busy === "story" ? "Skapar…" : "Story 9:16 ↓"}
            </button>
          </div>
          <div className="flex flex-col gap-3">
            <div className="overflow-hidden rounded-2xl border-[3px] border-fg">
              <Scaled width={1080} height={1080}>
                <ShareCard b={bundle} format="square" />
              </Scaled>
            </div>
            <button className="btn" onClick={() => download("square")} disabled={!!busy}>
              {busy === "square" ? "Skapar…" : "Kvadrat 1:1 ↓"}
            </button>
            <div className="card mt-2 p-4 text-sm">
              <div className="label mb-1">Bildtext</div>
              <p>{bundle.copy.shareCaption}</p>
              <button className="mt-3 text-sm font-bold underline" onClick={() => navigator.clipboard?.writeText(bundle.copy.shareCaption)}>
                Kopiera
              </button>
            </div>
          </div>
        </div>
        {error && <p className="font-bold text-accent2">{error}</p>}
      </div>
      {/* Full-size nodes for export, off screen */}
      <div aria-hidden style={{ position: "fixed", left: -20000, top: 0, pointerEvents: "none" }}>
        <ShareCard ref={storyRef} b={bundle} format="story" />
        <ShareCard ref={squareRef} b={bundle} format="square" />
      </div>
    </motion.div>
  );
}
