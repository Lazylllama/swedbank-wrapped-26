"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Blob, Marquee } from "@/components/motion/primitives";
import { Processing } from "@/components/ui/Processing";
import { useAiAvailable } from "@/components/ui/useAiAvailable";
import { EASE_SLAM } from "@/components/motion/clock";

const WORDS = ["Pressbyrån", "Foodora", "Systembolaget", "Swish", "ICA Nära", "SL", "Spotify", "Lönehelgen", "Klarna", "Max", "Steam", "Espresso House"];

export function Landing() {
  const ai = useAiAvailable();
  const [useAI, setUseAI] = useState(true);
  const [lang, setLang] = useState<"sv" | "en">("sv");
  const [dump, setDump] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    try {
      setDump(JSON.parse(await f.text()));
    } catch {
      setError("Det där är inte JSON. Välj en dump från Wrapped 26 (swedbank-wrapped-dump).");
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <main
      data-palette="acid"
      className="grain relative flex min-h-dvh flex-col overflow-hidden bg-bg text-fg"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onFile(e.dataTransfer.files[0]);
      }}
    >
      <Blob seed={3} color="#ff7ac6" className="-right-[18vw] -top-[12vh] w-[60vw] max-w-[620px]" />
      <Blob seed={11} color="#2747ff" className="-bottom-[20vh] -left-[20vw] w-[55vw] max-w-[560px]" />

      <header className="relative z-10 flex items-center justify-between px-5 pt-5 sm:px-10">
        <span className="chunk text-lg">Wrapped 26</span>
        <nav className="flex gap-4 text-sm font-bold">
          <Link href="/compare" className="underline-offset-4 hover:underline">Jämför</Link>
          <Link href="/design" className="underline-offset-4 hover:underline">Design</Link>
        </nav>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-10 sm:px-10">
        <p className="label mb-6">Inofficiellt · körs lokalt · ditt bankår 2026</p>
        <h1 className="display text-[clamp(64px,15vw,200px)]">
          {["Ditt", "år", "i", "kronor."].map((w, i) => (
            <motion.span
              key={w}
              className={`inline-block ${i === 3 ? "text-accent2" : ""}`}
              initial={{ opacity: 0, scale: 1.45, skewX: -12, filter: "blur(12px)" }}
              animate={{ opacity: 1, scale: 1, skewX: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.45, delay: 0.1 + i * 0.13, ease: EASE_SLAM }}
            >
              {w}&nbsp;
            </motion.span>
          ))}
        </h1>
        <p className="mt-4 max-w-xl text-lg font-medium sm:text-xl">
          Logga in med Mobilt BankID, låt Claude läsa ihop siffrorna, och få ditt år serverat som en story. Med roast. Du har blivit varnad.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <Option href="/login" emoji="📱" title="Logga in med BankID" text="Hämtar 2026 direkt från banken. Sessionen dör när du är klar." />
          <Option onClick={() => fileRef.current?.click()} emoji="📦" title="Importera dump" text="Har du en JSON-dump sen tidigare? Släpp den här." />
          <Option href="/demo" emoji="🎲" title="Prova demon" text="Ett påhittat år med påhittade vanor. Ingen inloggning." accent />
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        {error && <p className="mt-4 font-bold text-accent2">{error}</p>}

        <div className="mt-8 flex flex-wrap items-center gap-3 text-sm font-bold">
          <label className={`flex items-center gap-2 rounded-full border-2 border-fg px-4 py-2 ${ai === false ? "opacity-50" : ""}`}>
            <input type="checkbox" checked={useAI && ai !== false} disabled={ai === false} onChange={(e) => setUseAI(e.target.checked)} className="h-4 w-4 accent-[var(--fg)]" />
            Låt Claude skriva roasten
          </label>
          <div className="flex overflow-hidden rounded-full border-2 border-fg">
            {(["sv", "en"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} className={`px-4 py-2 uppercase ${lang === l ? "bg-fg text-bg" : ""}`} aria-pressed={lang === l}>
                {l}
              </button>
            ))}
          </div>
          {ai === false && <span className="opacity-80">Ingen Anthropic-inloggning hittad: kör <code className="rounded bg-fg/10 px-1">ant auth login</code> eller sätt ANTHROPIC_API_KEY.</span>}
        </div>
      </section>

      <div className="relative z-10 -rotate-2 border-y-[3px] border-fg bg-fg py-3 text-bg">
        <Marquee items={WORDS} speed={40} className="display text-4xl" />
      </div>

      <footer className="relative z-10 px-5 py-6 text-xs font-medium opacity-80 sm:px-10">
        Inofficiellt hobbyprojekt, ej kopplat till eller godkänt av Swedbank eller Sparbankerna. Använder samma metod som det öppna projektet SwedbankJson. Kör bara mot ditt eget konto, på din egen dator. Claude får bara se avrundade summor och butiksnamn, aldrig kontonummer, saldon eller Swish-namn.
      </footer>

      <AnimatePresence>
        {dump !== null && (
          <Processing dump={dump} source="import" useAI={useAI && ai === true} lang={lang} onCancel={() => setDump(null)} />
        )}
      </AnimatePresence>
    </main>
  );
}

function Option({ href, onClick, emoji, title, text, accent }: { href?: string; onClick?: () => void; emoji: string; title: string; text: string; accent?: boolean }) {
  const cls = `card group flex h-full flex-col gap-3 p-5 text-left transition-transform hover:-translate-y-1 hover:-rotate-1 ${accent ? "!bg-fg !text-bg" : ""}`;
  const body = (
    <>
      <span className="text-4xl transition-transform group-hover:scale-125">{emoji}</span>
      <span className="display text-4xl">{title}</span>
      <span className="text-sm font-medium opacity-80">{text}</span>
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <button onClick={onClick} className={cls}>
      {body}
    </button>
  );
}
