"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Explore } from "@/components/explore/Explore";
import { loadBundle } from "@/lib/bundle";
import { useIsClient } from "@/lib/hooks/use-is-client";
import { demoBundle } from "@/lib/pipeline";

export function ExploreClient({ demo = false }: { demo?: boolean }) {
  const isClient = useIsClient();
  const bundle = useMemo(() => (isClient ? (demo ? demoBundle() : loadBundle()) : null), [isClient, demo]);
  if (!isClient) return <div data-palette="ink" className="min-h-dvh bg-bg" />;
  if (!bundle)
    return (
      <main data-palette="ink" className="grid min-h-dvh place-items-center bg-bg p-6 text-fg">
        <div className="text-center">
          <h1 className="display text-6xl">Inget att utforska</h1>
          <Link href="/demo" className="btn mt-6 inline-flex">Kör demon</Link>
        </div>
      </main>
    );
  return <Explore bundle={bundle} backHref={demo ? "/demo" : "/wrapped"} />;
}
