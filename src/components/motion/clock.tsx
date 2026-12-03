"use client";

import { createContext, useContext } from "react";
import { useReducedMotion, type Transition } from "motion/react";

/**
 * Per-slide animation clock. `instant` is flipped when the viewer taps during
 * the entrance: every primitive then jumps to its settled state.
 */
export interface StoryClock {
  instant: boolean;
  /** False while a slide is rendered as a static preview (design page, explore). */
  playing: boolean;
  sound: boolean;
}

export const ClockContext = createContext<StoryClock>({ instant: false, playing: true, sound: true });

export function useClock() {
  const clock = useContext(ClockContext);
  const reduced = useReducedMotion() ?? false;
  return { ...clock, reduced, still: clock.instant || reduced };
}

export const EASE_SLAM = [0.2, 0.8, 0.2, 1] as const;
export const EASE_SETTLE = [0.33, 1, 0.68, 1] as const;
export const EASE_EXPO = [0.16, 1, 0.3, 1] as const;

/** Return a transition, collapsed to zero/fade when the clock says so. */
export function useTr() {
  const { instant, reduced } = useClock();
  return (base: Transition, fallback: Transition = { duration: 0.2 }): Transition => {
    if (instant) return { duration: 0 };
    if (reduced) return { ...fallback, delay: 0 };
    return base;
  };
}
