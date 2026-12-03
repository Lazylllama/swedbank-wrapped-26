"use client";

import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { WrappedBundle } from "@/lib/bundle";
import { haptic, isSoundOn, onSoundChange, setSoundOn, unlockAudio, whoosh } from "@/lib/sfx/synth";
import { SLIDE_DURATION, SLIDE_PALETTE, type SlideId } from "@/lib/slides";
import { ClockContext } from "../motion/clock";
import { Blob } from "../motion/primitives";
import { ActionsContext, type StoryActions } from "./actions";
import { makeSlideProps } from "./kit";
import { SLIDES, availableSlides } from "./registry";

const SETTLE_MS = 1700;

export function StoryPlayer({ bundle, actions, startAt = 0 }: { bundle: WrappedBundle; actions: Omit<StoryActions, "replay">; startAt?: number }) {
  const ids = useMemo(() => availableSlides(bundle), [bundle]);
  const [index, setIndex] = useState(Math.min(startAt, ids.length - 1));
  const [dir, setDir] = useState<1 | -1>(1);
  const [userPaused, setUserPaused] = useState(false);
  const [held, setHeld] = useState(false);
  // Which slide run was tapped to settle; a new slide/replay key resets it implicitly.
  const [instantKey, setInstantKey] = useState<string | null>(null);
  const sound = useSyncExternalStore(onSoundChange, isSoundOn, () => true);
  const [playKey, setPlayKey] = useState(0);
  const reduced = useReducedMotion() ?? false;
  const progress = useMotionValue(0);
  const elapsed = useRef(0);
  const id = ids[index];
  const duration = SLIDE_DURATION[id];
  const paused = userPaused || held;
  const runKey = `${index}-${playKey}`;
  const instant = instantKey === runKey;

  const go = useCallback(
    (delta: 1 | -1) => {
      setIndex((i) => {
        const n = Math.max(0, Math.min(ids.length - 1, i + delta));
        if (n !== i) {
          setDir(delta);
          whoosh(delta);
          haptic(8);
        }
        return n;
      });
    },
    [ids.length],
  );

  const goTo = useCallback((n: number) => {
    setIndex((i) => {
      setDir(n >= i ? 1 : -1);
      return n;
    });
    whoosh(1);
  }, []);

  // Reset clock per slide
  useEffect(() => {
    elapsed.current = 0;
    progress.set(0);
  }, [index, playKey, progress]);

  // Auto-advance timer
  useEffect(() => {
    if (!duration || reduced) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      if (!paused && document.visibilityState === "visible") {
        elapsed.current += dt;
        progress.set(Math.min(1, elapsed.current / (duration * 1000)));
        if (elapsed.current >= duration * 1000) {
          go(1);
          return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [duration, paused, reduced, go, progress, index]);

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " ") {
        e.preventDefault();
        setUserPaused((p) => !p);
      } else if (e.key.toLowerCase() === "m") setSoundOn(!isSoundOn());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // Pointer: tap sides, hold to pause, swipe
  const down = useRef<{ x: number; y: number; t: number; timer: ReturnType<typeof setTimeout> | null } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    unlockAudio();
    if ((e.target as HTMLElement).closest("[data-nav-ignore]")) return;
    const timer = setTimeout(() => setHeld(true), 220);
    down.current = { x: e.clientX, y: e.clientY, t: performance.now(), timer };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = down.current;
    down.current = null;
    if (!d) return;
    if (d.timer) clearTimeout(d.timer);
    if (held) {
      setHeld(false);
      return;
    }
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - d.y)) {
      go(dx < 0 ? 1 : -1);
      return;
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const left = e.clientX - rect.left < rect.width * 0.3;
    if (left) return go(-1);
    if (!instant && elapsed.current < SETTLE_MS && !reduced) {
      setInstantKey(runKey);
      return;
    }
    go(1);
  };

  const palette = SLIDE_PALETTE[id];
  const Slide = SLIDES[id];
  const slideProps = makeSlideProps(bundle, id);
  const allActions: StoryActions = {
    ...actions,
    replay: () => {
      setIndex(0);
      setPlayKey((k) => k + 1);
    },
  };

  return (
    <ActionsContext.Provider value={allActions}>
      <div data-palette={palette} className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden transition-colors duration-500">
        {/* Desktop backdrop */}
        <div className="pointer-events-none absolute inset-0 opacity-40 blur-3xl" aria-hidden>
          <Blob seed={index + 3} color="var(--accent)" className="-left-[10vw] -top-[10vh] w-[55vw]" />
          <Blob seed={index + 9} color="var(--accent2)" className="-bottom-[15vh] -right-[10vw] w-[50vw]" />
        </div>

        <button
          className="btn btn-ghost absolute left-6 top-1/2 hidden -translate-y-1/2 md:inline-flex"
          onClick={() => go(-1)}
          disabled={index === 0}
          aria-label="Föregående"
        >
          ←
        </button>
        <button
          className="btn btn-ghost absolute right-6 top-1/2 hidden -translate-y-1/2 md:inline-flex"
          onClick={() => go(1)}
          disabled={index === ids.length - 1}
          aria-label="Nästa"
        >
          →
        </button>

        <div
          className="story-frame relative overflow-hidden bg-bg"
          style={{ touchAction: "pan-y" }}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            setHeld(false);
            down.current = null;
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <AnimatePresence initial={false} custom={dir} mode="popLayout">
            <motion.div
              key={`${id}-${playKey}`}
              className="absolute inset-0"
              custom={dir}
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.12, rotate: dir * 3, filter: "blur(10px)" }}
              animate={{ opacity: 1, scale: 1, rotate: 0, filter: "blur(0px)" }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, rotate: dir * -2, filter: "blur(6px)" }}
              transition={{ duration: reduced ? 0.2 : 0.42, ease: [0.16, 1, 0.3, 1] }}
            >
              <ClockContext.Provider value={{ instant, playing: true, sound }}>
                <Slide {...slideProps} />
              </ClockContext.Provider>
            </motion.div>
          </AnimatePresence>

          {/* Chrome */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-50 px-[3cqw] pt-[2cqh]" style={{ color: "var(--fg)" }}>
            <div className="flex gap-[1cqw]">
              {ids.map((sid, i) => (
                <ProgressSeg key={sid} state={i < index ? "done" : i === index ? "active" : "todo"} progress={progress} onClick={() => goTo(i)} />
              ))}
            </div>
            <div className="mt-[1.2cqh] flex items-center justify-between">
              <span className="chunk text-[max(13px,3.6cqw)]">Wrapped 26</span>
              <div className="pointer-events-auto flex items-center gap-2" data-nav-ignore>
                <IconBtn label={paused ? "Spela" : "Pausa"} onClick={() => setUserPaused((p) => !p)}>
                  {paused ? "▶" : "❚❚"}
                </IconBtn>
                <IconBtn label={sound ? "Stäng av ljud" : "Sätt på ljud"} onClick={() => { unlockAudio(); setSoundOn(!sound); }}>
                  {sound ? "🔊" : "🔇"}
                </IconBtn>
                <Link href="/" className="grid h-9 w-9 place-items-center rounded-full border-2 border-current text-sm font-bold" aria-label="Stäng">
                  ✕
                </Link>
              </div>
            </div>
          </div>
          {paused && (
            <div className="pointer-events-none absolute bottom-[3cqh] left-1/2 z-50 -translate-x-1/2">
              <span className="label rounded-full bg-fg px-3 py-1 text-bg">Pausad</span>
            </div>
          )}
        </div>

        <p className="label pointer-events-none absolute bottom-3 hidden text-[11px] opacity-70 md:block">
          ← → byt · mellanslag pausa · M ljud · håll inne för att pausa
        </p>
      </div>
    </ActionsContext.Provider>
  );
}

function ProgressSeg({ state, progress, onClick }: { state: "done" | "active" | "todo"; progress: MotionValue<number>; onClick: () => void }) {
  const width = useTransform(progress, (v) => `${v * 100}%`);
  return (
    <button className="pointer-events-auto relative h-[5px] flex-1 overflow-hidden rounded-full" style={{ background: "color-mix(in oklab, var(--fg) 25%, transparent)" }} onClick={onClick} data-nav-ignore aria-label="Hoppa till slide">
      <motion.span className="absolute inset-y-0 left-0 rounded-full bg-fg" style={{ width: state === "done" ? "100%" : state === "active" ? width : "0%" }} />
    </button>
  );
}

function IconBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button className="grid h-9 w-9 place-items-center rounded-full border-2 border-current text-sm font-bold" onClick={onClick} aria-label={label} title={label}>
      {children}
    </button>
  );
}

export type { SlideId };
