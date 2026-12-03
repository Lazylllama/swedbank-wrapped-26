"use client";

import { useEffect, useState } from "react";
import { aiAvailable } from "@/lib/pipeline";

export function useAiAvailable() {
  const [ai, setAi] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    aiAvailable().then((v) => alive && setAi(v));
    return () => {
      alive = false;
    };
  }, []);
  return ai;
}
