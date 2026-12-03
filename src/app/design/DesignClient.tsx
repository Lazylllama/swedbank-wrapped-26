"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { ClockContext, EASE_EXPO, EASE_SETTLE, EASE_SLAM } from "@/components/motion/clock";
import { Blob, CountUp, EmojiRain, GrowBar, Marquee, Pop, Scramble, Stamp, WordSlam } from "@/components/motion/primitives";
import { ShareCard, Scaled } from "@/components/share/ShareCard";
import { makeSlideProps } from "@/components/story/kit";
import { SLIDES, availableSlides } from "@/components/story/registry";
import { useIsClient } from "@/lib/hooks/use-is-client";
import { demoBundle } from "@/lib/pipeline";
import { haptic, hit, pop, riser, setSoundOn, shimmer, tick, unlockAudio, whoosh } from "@/lib/sfx/synth";
import { PALETTES, SLIDE_DURATION, SLIDE_PALETTE, type SlideId } from "@/lib/slides";

const NAV = ["Färger", "Typografi", "Rörelse", "Komponenter", "Ljud", "Slides", "Delning"];

export function DesignClient() {
  const isClient = useIsClient();
  const bundle = useMemo(() => (isClient ? demoBundle() : null), [isClient]);

  return (
    <main data-palette="cream" className="min-h-dvh bg-bg text-fg">
      <header data-palette="ink" className="grain relative overflow-hidden px-5 pb-14 pt-6 sm:px-10">
        <Blob seed={2} color="var(--accent)" className="-right-[10vw] -top-[20vh] w-[45vw] max-w-[480px] opacity-80" />
        <Blob seed={9} color="var(--accent2)" className="bottom-[-30%] right-[25%] w-[22vw] max-w-[260px] opacity-80" />
        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="chunk text-lg">← Wrapped 26</Link>
          <Link href="/demo" className="btn btn-accent !px-4 !py-2 text-sm">Spela demon ▶</Link>
        </div>
        <h1 className="display relative z-10 mt-10 text-[clamp(64px,14vw,180px)]">Designsystem</h1>
        <p className="relative z-10 mt-4 max-w-2xl text-lg font-medium">
          Allt som bygger Wrapped 26: tio paletter, tre typsnitt, en handfull rörelseprimitiver, syntljud utan ljudfiler och sjutton slides. Allt nedan är levande komponenter med demodata, inte bilder.
        </p>
        <nav className="relative z-10 mt-8 flex flex-wrap gap-2">
          {NAV.map((n) => (
            <a key={n} href={`#${n}`} className="rounded-full border-2 border-fg px-4 py-1.5 text-sm font-bold hover:bg-fg hover:text-bg">
              {n}
            </a>
          ))}
        </nav>
      </header>

      <Section id="Färger" title="Färger" lead="Varje slide har en egen palett, satt med data-palette. Fyra tokens per palett: bg, fg, accent, accent2. Grannslides delar aldrig palett.">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {PALETTES.map((p) => (
            <div key={p} data-palette={p} className="overflow-hidden rounded-[22px] border-[3px] border-black shadow-[5px_5px_0_#000]">
              <div className="grain relative flex h-32 flex-col justify-between p-4">
                <span className="display text-4xl">{p}</span>
                <div className="flex gap-1.5">
                  {["--fg", "--accent", "--accent2"].map((v) => (
                    <span key={v} className="h-6 w-6 rounded-full border-2 border-fg" style={{ background: `var(${v})` }} />
                  ))}
                </div>
              </div>
              <Hexes />
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-2 text-xs font-bold">
          {(Object.entries(SLIDE_PALETTE) as [SlideId, string][]).map(([s, p]) => (
            <span key={s} data-palette={p} className="rounded-full border-2 border-black px-3 py-1">
              {s} · {p}
            </span>
          ))}
        </div>
      </Section>

      <Section id="Typografi" title="Typografi" lead="Display: Anton, versaler, tät radhöjd (0.94). Chunk: Bricolage Grotesque 800 för knappar och etiketter med tyngd. Brödtext: Space Grotesk. Minsta textstorlek är 12 px (Flashback körde 11, det var för litet).">
        <div className="space-y-6">
          <Spec name=".display · Anton 400 · uppercase · lh 0.94">
            <div className="display text-[clamp(48px,9vw,110px)]">329 420 kr försvann</div>
          </Spec>
          <Spec name=".chunk · Bricolage 800">
            <div className="chunk text-4xl">Stamkund deluxe på Pressbyrån</div>
          </Spec>
          <Spec name=".label · Space Grotesk 700 · tracking 0.14em · min 12px">
            <div className="label text-sm">Du spenderade totalt</div>
          </Spec>
          <Spec name="body · Space Grotesk 500">
            <p className="max-w-xl text-lg font-medium">Det blir 978 kr om dagen. Varje dag. Även söndagar. Siffror i löptext får understrykning i accent2.</p>
          </Spec>
          <Spec name=".outline-text">
            <div className="display outline-text text-7xl">Systemet</div>
          </Spec>
          <Spec name="fitSize(): rubriker krymper så längsta ordet ryms på en rad">
            <div className="display text-3xl">PRENUMERATIONSHÖGEN · NATTAKTIVA KAFFEMÄKLAREN</div>
          </Spec>
        </div>
      </Section>

      <Section id="Rörelse" title="Rörelse" lead="Varje slide: rubriken slammas in ord för ord, innehållet kaskaderar, allt har landat inom 1,5 s. Tryck under intro så hoppar allt till slutläget. prefers-reduced-motion ger 200 ms fades och ingen autoplay.">
        <div className="grid gap-4 md:grid-cols-3">
          <Curve name="EASE_SLAM" bez={EASE_SLAM} note="WordSlam: 0.45 s, 0.13 s stagger, scale 1.45 → 1, skew -12°, blur 12px" />
          <Curve name="EASE_SETTLE" bez={EASE_SETTLE} note="Rise/Fade kaskad: 0.1 s stagger" />
          <Curve name="EASE_EXPO" bez={EASE_EXPO} note="Slidebyten 0.42 s, kort, kvitto" />
        </div>
        <div className="mt-6 grid gap-2 text-sm font-bold sm:grid-cols-3 lg:grid-cols-6">
          {(Object.entries(SLIDE_DURATION) as [SlideId, number][]).map(([s, d]) => (
            <span key={s} className="rounded-xl border-2 border-fg px-3 py-2">
              {s}: {d ? `${d} s` : "stannar"}
            </span>
          ))}
        </div>
      </Section>

      <Section id="Komponenter" title="Komponenter" lead="Rörelseprimitiver och UI-byggstenar. Tryck på en ruta för att spela om den.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Demo name="WordSlam" palette="ember">
            <WordSlam segments={[{ text: "Lönehelgen är " }, { text: "verklig", hot: true }]} className="display text-6xl" sound={false} />
          </Demo>
          <Demo name="CountUp" palette="acid">
            <div className="display text-6xl">
              <CountUp value={329420} sound={false} format={(v) => `${Math.round(v).toLocaleString("sv-SE")}\u00a0kr`} />
            </div>
          </Demo>
          <Demo name="Stamp" palette="cream">
            <Stamp delay={0.3}>
              <span className="display rounded-md border-[3px] border-[#e01b24] px-3 pt-1 text-5xl text-[#e01b24]">GLÖMD?</span>
            </Stamp>
          </Demo>
          <Demo name="Pop + sticker" palette="cobalt">
            <Pop delay={0.2}>
              <span className="sticker text-lg">Pengarna gick inte. De sprang.</span>
            </Pop>
          </Demo>
          <Demo name="Scramble" palette="lilac">
            <Scramble text="Systembolaget öppnar en kassa i ditt namn." className="chunk text-xl" delay={0.1} />
          </Demo>
          <Demo name="GrowBar" palette="mint">
            <div className="flex h-32 items-end gap-2">
              {[40, 70, 55, 100, 62, 30].map((p, i) => (
                <div key={i} className="h-full w-8">
                  <GrowBar pct={p} />
                </div>
              ))}
            </div>
          </Demo>
          <Demo name="Blob" palette="bubblegum">
            <div className="relative h-36">
              <Blob seed={4} color="var(--accent)" className="left-[10%] top-0 w-36" />
              <Blob seed={8} color="var(--accent2)" className="right-[10%] top-4 w-28" />
            </div>
          </Demo>
          <Demo name="EmojiRain" palette="tomato">
            <div className="relative h-36 overflow-hidden">
              <EmojiRain emoji={["☕", "🍷", "🛵"]} count={14} delay={0.1} />
            </div>
          </Demo>
          <Demo name="Marquee" palette="ink">
            <div className="-mx-5 border-y-2 border-fg py-2">
              <Marquee items={["Pressbyrån", "Foodora", "ICA Nära", "SL"]} className="display text-3xl" />
            </div>
          </Demo>
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button className="btn">.btn</button>
          <button className="btn btn-accent">.btn-accent</button>
          <button className="btn btn-ghost">.btn-ghost</button>
          <button className="btn" disabled>disabled</button>
          <span className="sticker">.sticker</span>
          <div className="card px-5 py-3 font-bold">.card</div>
        </div>
      </Section>

      <Section id="Ljud" title="Ljud" lead="Web Audio-synt, inga ljudfiler. Avstängt tills första tryck (webbläsarna kräver det). Haptik via navigator.vibrate där det finns.">
        <div className="flex flex-wrap gap-3">
          {(
            [
              ["whoosh", () => whoosh(1)],
              ["hit", () => hit(1)],
              ["tick", () => tick(1)],
              ["pop", () => pop()],
              ["shimmer", () => shimmer()],
              ["riser", () => riser(1.6)],
              ["haptic", () => haptic([20, 40, 20])],
            ] as [string, () => void][]
          ).map(([n, fn]) => (
            <button
              key={n}
              className="btn"
              onClick={() => {
                unlockAudio();
                setSoundOn(true);
                fn();
              }}
            >
              ▶ {n}
            </button>
          ))}
        </div>
      </Section>

      <Section id="Slides" title="Slides" lead="Alla sjutton i slutläge med demodatan och fixturtexterna. Tryck ▶ på en för att se entrén. Slides utan data (t.ex. Swish om du aldrig swishar) hoppas över i spelaren.">
        {bundle && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-6">
            {availableSlides(bundle).map((id, i) => (
              <SlideTile key={id} id={id} n={i + 1} bundle={bundle} />
            ))}
          </div>
        )}
      </Section>

      <Section id="Delning" title="Delningskort" lead="Exporteras som PNG i 1080×1920 och 1080×1080. Bara persona och sammanställda siffror, aldrig kontonummer, saldon eller Swish-namn.">
        {bundle && (
          <div className="grid gap-6 sm:grid-cols-[9fr_16fr]">
            <div className="overflow-hidden rounded-2xl border-[3px] border-black">
              <Scaled width={1080} height={1920}>
                <ShareCard b={bundle} format="story" />
              </Scaled>
            </div>
            <div className="self-start overflow-hidden rounded-2xl border-[3px] border-black">
              <Scaled width={1080} height={1080}>
                <ShareCard b={bundle} format="square" />
              </Scaled>
            </div>
          </div>
        )}
      </Section>

      <footer className="px-5 py-10 text-sm font-medium opacity-70 sm:px-10">Wrapped 26 · inofficiellt · ej kopplat till Swedbank</footer>
    </main>
  );
}

function Section({ id, title, lead, children }: { id: string; title: string; lead: string; children: ReactNode }) {
  return (
    <section id={id} className="mx-auto max-w-7xl scroll-mt-6 border-b-[3px] border-fg/15 px-5 py-14 sm:px-10">
      <h2 className="display text-[clamp(44px,8vw,96px)]">{title}</h2>
      <p className="mb-8 mt-3 max-w-2xl font-medium opacity-80">{lead}</p>
      {children}
    </section>
  );
}

function Spec({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="border-t-2 border-fg/20 pt-3">
      <div className="label mb-2 text-[12px] opacity-60">{name}</div>
      {children}
    </div>
  );
}

function Hexes() {
  return (
    <div
      className="grid grid-cols-2 gap-x-3 gap-y-1 bg-white px-4 py-2 font-mono text-[12px] leading-tight text-black"
      ref={(el) => {
        if (!el) return;
        const host = el.parentElement!;
        const cs = getComputedStyle(host);
        el.querySelectorAll<HTMLElement>("[data-v]").forEach((n) => {
          n.textContent = cs.getPropertyValue(n.dataset.v!).trim();
        });
      }}
    >
      {["--bg", "--fg", "--accent", "--accent2"].map((v) => (
        <div key={v}>
          <div className="opacity-50">{v.slice(2)}</div>
          <div data-v={v} />
        </div>
      ))}
    </div>
  );
}

function Curve({ name, bez, note }: { name: string; bez: readonly [number, number, number, number]; note: string }) {
  const [k, setK] = useState(0);
  const d = `M 0 100 C ${bez[0] * 100} ${100 - bez[1] * 100}, ${bez[2] * 100} ${100 - bez[3] * 100}, 100 0`;
  return (
    <button className="card p-4 text-left" onClick={() => setK((x) => x + 1)}>
      <div className="chunk">{name}</div>
      <svg viewBox="-6 -6 112 112" className="my-3 h-32 w-full">
        <path d="M0 100 L100 0" stroke="currentColor" strokeOpacity={0.15} strokeWidth={1.5} fill="none" />
        <path d={d} stroke="currentColor" strokeWidth={4} fill="none" strokeLinecap="round" />
      </svg>
      <div className="relative h-3 rounded-full bg-fg/15">
        <motion.span key={k} className="absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-accent" initial={{ left: "0%" }} animate={{ left: "calc(100% - 20px)" }} transition={{ duration: 1, ease: [...bez] as [number, number, number, number] }} />
      </div>
      <p className="mt-3 text-xs font-medium opacity-70">{note} · cubic-bezier({bez.join(", ")})</p>
    </button>
  );
}

function Demo({ name, palette, children }: { name: string; palette: string; children: ReactNode }) {
  const [k, setK] = useState(0);
  return (
    <button data-palette={palette} className="grain relative flex min-h-56 flex-col overflow-hidden rounded-[22px] border-[3px] border-black p-5 text-left shadow-[5px_5px_0_#000]" onClick={() => setK((x) => x + 1)}>
      <span className="label mb-4 text-[12px] opacity-70">{name} · ↻</span>
      <div key={k} className="relative flex flex-1 items-center">
        <ClockContext.Provider value={{ instant: false, playing: true, sound: false }}>{children}</ClockContext.Provider>
      </div>
    </button>
  );
}

function SlideTile({ id, n, bundle }: { id: SlideId; n: number; bundle: ReturnType<typeof demoBundle> }) {
  const [play, setPlay] = useState(0);
  const Slide = SLIDES[id];
  const props = useMemo(() => makeSlideProps(bundle, id), [bundle, id]);
  return (
    <figure>
      <div className="relative aspect-[9/16] overflow-hidden rounded-[20px] border-[3px] border-black shadow-[6px_6px_0_#000]" style={{ containerType: "size" }}>
        <ClockContext.Provider value={{ instant: play === 0, playing: play > 0, sound: false }}>
          <div key={play} className="absolute inset-0">
            <Slide {...props} />
          </div>
        </ClockContext.Provider>
        <button className="absolute bottom-3 right-3 z-[60] grid h-10 w-10 place-items-center rounded-full border-[3px] border-black bg-white font-bold text-black" onClick={() => setPlay((p) => p + 1)} aria-label={`Spela ${id}`}>
          ▶
        </button>
      </div>
      <figcaption className="mt-2 flex justify-between text-sm font-bold">
        <span>
          {String(n).padStart(2, "0")} · {id}
        </span>
        <span className="opacity-60">{SLIDE_PALETTE[id]}</span>
      </figcaption>
    </figure>
  );
}
