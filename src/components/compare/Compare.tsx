"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { EASE_EXPO, EASE_SLAM } from "@/components/motion/clock";
import { Blob } from "@/components/motion/primitives";
import { loadBundle, makeBundle } from "@/lib/bundle";
import { DEMO_COPY } from "@/lib/demo/fixture-copy";
import { generateDemoDump } from "@/lib/demo/generate";
import { loadFriends, parseFriendExport, saveFriends, toFriendExport, type FriendExport } from "@/lib/friend";
import { useIsClient } from "@/lib/hooks/use-is-client";
import { formatKr, formatNumber } from "@/lib/normalize/amount";
import { normalizeDump } from "@/lib/normalize/transaction";
import { buildWrapped, type WrappedStats } from "@/lib/stats/build";

interface Battle {
  id: string;
  emoji: string;
  title: string;
  value: (s: WrappedStats) => number;
  fmt: (v: number) => string;
  /** Who "wins": the bigger number, or the smaller (e.g. faster payday burn is not a win). */
  winner: "more" | "less";
  verdict: [string, string];
}

const sig = (s: WrappedStats, tag: string) => s.signature.find((x) => x.tag === tag);
const cat = (s: WrappedStats, b: string) => s.categories.find((c) => c.bucket === b)?.ore ?? 0;

const BATTLES: Battle[] = [
  { id: "spent", emoji: "💸", title: "Spenderade mest", value: (s) => s.money.spentOre, fmt: (v) => formatKr(v), winner: "more", verdict: ["{w} lät pengarna flöda.", "{l} höll i plånboken."] },
  { id: "fika", emoji: "☕", title: "Fika & restaurang", value: (s) => cat(s, "fika"), fmt: (v) => formatKr(v), winner: "more", verdict: ["{w} bor typ på café.", "{l} gör kaffe hemma. Respekt."] },
  { id: "kaffe", emoji: "🥤", title: "Kaffeköp", value: (s) => sig(s, "kaffe")?.count ?? 0, fmt: (v) => `${formatNumber(v)} st`, winner: "more", verdict: ["{w} är koffeinberoende på papper.", ""] },
  { id: "systemet", emoji: "🍷", title: "Systemet-besök", value: (s) => sig(s, "systemet")?.count ?? 0, fmt: (v) => `${formatNumber(v)} st`, winner: "more", verdict: ["{w} och kassapersonalen är på förnamn.", ""] },
  { id: "leverans", emoji: "🛵", title: "Hemleveranser", value: (s) => sig(s, "leverans")?.count ?? 0, fmt: (v) => `${formatNumber(v)} st`, winner: "more", verdict: ["{w} har inte lagat mat sen februari.", ""] },
  { id: "swish", emoji: "📲", title: "Swishar skickade", value: (s) => s.swish.sentCount, fmt: (v) => `${formatNumber(v)} st`, winner: "more", verdict: ["{w} är gängets bank.", "{l} låter andra betala."] },
  { id: "subs", emoji: "🔁", title: "Prenumerationer per år", value: (s) => s.subscriptions.totalYearlyOre, fmt: (v) => formatKr(v), winner: "more", verdict: ["{w} prenumererar på allt.", ""] },
  { id: "saved", emoji: "🐷", title: "Sparkvot", value: (s) => s.money.savingsRatePct, fmt: (v) => `${formatNumber(v)} %`, winner: "more", verdict: ["{w} är den vuxna här.", "{l} lever i nuet."] },
  { id: "payday", emoji: "⏳", title: "Dagar till halva lönen", value: (s) => s.payday.avgDaysTo50 ?? 0, fmt: (v) => `${formatNumber(v)} d`, winner: "less", verdict: ["{w} bränner lönen snabbast.", "{l} får den att räcka."] },
];

function demoFriend(seed: number, name: string, persona: [string, string, string]): FriendExport {
  const b = makeBundle(buildWrapped(normalizeDump(generateDemoDump(seed))), { ...DEMO_COPY, persona: { ...DEMO_COPY.persona, adjective: persona[0], noun: persona[1], emoji: persona[2] } }, { source: "demo", generatedBy: "fixture", lang: "sv" });
  return toFriendExport(b, name);
}

export function Compare() {
  const isClient = useIsClient();
  const me = useMemo(() => {
    if (!isClient) return null;
    const b = loadBundle();
    return b ? toFriendExport(b, "Du") : null;
  }, [isClient]);
  const [friends, setFriendsState] = useState<FriendExport[] | null>(null);
  const stored = useMemo(() => (isClient ? loadFriends() : []), [isClient]);
  const list = useMemo(() => friends ?? stored, [friends, stored]);
  const setFriends = (f: FriendExport[]) => {
    setFriendsState(f);
    saveFriends(f);
  };
  const [pair, setPair] = useState<[number, number]>([0, 1]);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const people = useMemo(() => (me ? [me, ...list] : list), [me, list]);

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    setError(null);
    const added: FriendExport[] = [];
    for (const f of Array.from(files)) {
      try {
        added.push(parseFriendExport(JSON.parse(await f.text())));
      } catch {
        setError(`${f.name} är inte en Wrapped 26-kompisfil.`);
      }
    }
    setFriends([...list, ...added]);
    if (fileRef.current) fileRef.current.value = "";
  };

  const addDemo = () =>
    setFriends([
      ...list,
      demoFriend(7, "Alva", ["SWISH-", "BANKEN", "📲"]),
      demoFriend(99, "Hugo", ["NATTAKTIVA", "KAFFEMÄKLAREN", "☕"]),
      demoFriend(1312, "Elsa", ["SNÅLA", "STRATEGEN", "🧮"]),
    ]);

  if (!isClient) return <div data-palette="lilac" className="min-h-dvh bg-bg" />;
  const a = people[pair[0]];
  const b = people[pair[1]];

  return (
    <main data-palette="lilac" className="grain relative min-h-dvh overflow-x-hidden bg-bg pb-20 text-fg">
      <Blob seed={5} color="var(--accent)" className="-left-[15vw] -top-[10vh] w-[50vw] max-w-[520px] opacity-60" />
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 pt-5 sm:px-10">
        <Link href="/" className="chunk text-lg">← Wrapped 26</Link>
        <div className="flex gap-2">
          <button className="btn !px-4 !py-2 text-sm" onClick={() => fileRef.current?.click()}>+ Kompisfil</button>
          <button className="btn btn-ghost !px-4 !py-2 text-sm" onClick={addDemo}>+ Demokompisar</button>
          {list.length > 0 && (
            <button className="btn btn-ghost !px-4 !py-2 text-sm" onClick={() => { setFriends([]); setPair([0, 1]); }}>Rensa</button>
          )}
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
      </header>

      <section className="relative z-10 mx-auto max-w-5xl px-5 pt-10 sm:px-10">
        <h1 className="display text-[clamp(56px,13vw,150px)]">Jämför</h1>
        <p className="mt-2 max-w-xl font-medium">
          Kompisar exporterar sin Wrapped från sista sliden (&quot;Exportera för kompis&quot;). Filen har bara sammanställda siffror och persona, inga transaktioner eller saldon. Allt stannar i din webbläsare.
        </p>
        {error && <p className="mt-3 font-bold">{error}</p>}
      </section>

      {people.length > 0 && <Carousel people={people} onPick={(i) => setPair(([x]) => (i === x ? [x, pair[1]] : [x, i]))} active={pair} />}

      {people.length < 2 ? (
        <section className="relative z-10 mx-auto max-w-5xl px-5 pt-10 sm:px-10">
          <div className="card p-6">
            <p className="chunk text-xl">{me ? "Lägg till minst en kompis för att börja bråka." : "Kör din egen Wrapped först (eller demon), eller lägg till två kompisfiler."}</p>
            {!me && <Link href="/demo" className="btn mt-4 inline-flex">Kör demon</Link>}
          </div>
        </section>
      ) : (
        a && b && <HeadToHead key={`${pair[0]}-${pair[1]}`} a={a} b={b} people={people} pair={pair} setPair={setPair} />
      )}
    </main>
  );
}

function Carousel({ people, onPick, active }: { people: FriendExport[]; onPick: (i: number) => void; active: [number, number] }) {
  return (
    <div className="relative z-10 mx-auto mt-8 flex max-w-5xl snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 pt-4 sm:px-10" aria-label="Personas">
      {people.map((p, i) => {
        const on = active.includes(i);
        return (
          <motion.button
            key={`${p.name}-${i}`}
            onClick={() => onPick(i)}
            className="card relative w-[220px] shrink-0 snap-center p-4 text-left"
            data-palette={(["blood", "cobalt", "mint", "ember", "bubblegum", "acid"] as const)[i % 6]}
            style={{ background: "var(--bg)", color: "var(--fg)" }}
            initial={{ opacity: 0, y: 30, rotate: (i % 2 ? 1 : -1) * 6 }}
            animate={{ opacity: 1, y: on ? -8 : 0, rotate: on ? 0 : (i % 2 ? 1 : -1) * 3, scale: on ? 1.04 : 0.96 }}
            transition={{ delay: i * 0.06, type: "spring", stiffness: 220, damping: 20 }}
            aria-pressed={on}
          >
            <div className="label text-[12px] opacity-80">{p.name}</div>
            <div className="mt-1 text-3xl">{p.copy.persona.emoji}</div>
            <div className="display mt-1 text-2xl">
              <span className="text-accent">{p.copy.persona.adjective}</span> {p.copy.persona.noun}
            </div>
            {on && <span className="sticker absolute -right-2 -top-3 text-xs">{active[0] === i ? "A" : "B"}</span>}
          </motion.button>
        );
      })}
    </div>
  );
}

function HeadToHead({ a, b, people, pair, setPair }: { a: FriendExport; b: FriendExport; people: FriendExport[]; pair: [number, number]; setPair: (p: [number, number]) => void }) {
  const [i, setI] = useState(0);
  const battles = BATTLES.filter((x) => x.value(a.stats) > 0 || x.value(b.stats) > 0);
  const tally = battles.reduce(
    (t, x) => {
      const va = x.value(a.stats);
      const vb = x.value(b.stats);
      if (va === vb) return t;
      const aWins = x.winner === "more" ? va > vb : va < vb;
      return aWins ? [t[0] + 1, t[1]] : [t[0], t[1] + 1];
    },
    [0, 0],
  );
  const x = battles[i];
  const done = i >= battles.length;

  return (
    <section className="relative z-10 mx-auto max-w-5xl px-5 sm:px-10">
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm font-bold">
        <select className="rounded-full border-[3px] border-fg bg-bg px-3 py-2" value={pair[0]} onChange={(e) => setPair([+e.target.value, pair[1]])} aria-label="Person A">
          {people.map((p, k) => <option key={k} value={k}>{p.name}</option>)}
        </select>
        <span className="display text-3xl">vs</span>
        <select className="rounded-full border-[3px] border-fg bg-bg px-3 py-2" value={pair[1]} onChange={(e) => setPair([pair[0], +e.target.value])} aria-label="Person B">
          {people.map((p, k) => <option key={k} value={k}>{p.name}</option>)}
        </select>
      </div>

      <div data-palette={done ? "ink" : (["ember", "cobalt", "mint", "tomato", "acid", "bubblegum", "blood", "cream", "lilac"] as const)[i % 9]} className="grain relative overflow-hidden rounded-[28px] border-[3px] border-black bg-bg p-6 text-fg shadow-[8px_8px_0_#000] sm:p-10">
        <AnimatePresence mode="wait">
          {done ? (
            <motion.div key="final" initial={{ opacity: 0, scale: 1.1 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: EASE_SLAM }}>
              <div className="label">Slutresultat</div>
              <div className="display mt-2 text-[clamp(48px,11vw,120px)]">
                {tally[0] === tally[1] ? "Oavgjort." : `${tally[0] > tally[1] ? a.name : b.name} vinner.`}
              </div>
              <div className="display mt-2 text-5xl">
                {tally[0]}–{tally[1]}
              </div>
              <p className="mt-4 max-w-md font-medium">&quot;Vinna&quot; betyder här att spendera mest på dumheter. Grattis, typ.</p>
              <button className="btn mt-6" onClick={() => setI(0)}>Igen ↺</button>
            </motion.div>
          ) : (
            <motion.div key={x.id} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.35, ease: EASE_EXPO }}>
              <BattleCard battle={x} a={a} b={b} />
            </motion.div>
          )}
        </AnimatePresence>
        <div className="mt-8 flex items-center justify-between">
          <span className="label">{done ? "" : `${i + 1} / ${battles.length}`}</span>
          <div className="flex gap-2">
            <button className="btn btn-ghost !px-4 !py-2" onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0}>←</button>
            <button className="btn !px-5 !py-2" onClick={() => setI((v) => Math.min(battles.length, v + 1))} disabled={done}>{i === battles.length - 1 ? "Resultat" : "Nästa →"}</button>
          </div>
        </div>
      </div>
    </section>
  );
}

function BattleCard({ battle, a, b }: { battle: Battle; a: FriendExport; b: FriendExport }) {
  const va = battle.value(a.stats);
  const vb = battle.value(b.stats);
  const max = Math.max(va, vb, 1);
  const tie = va === vb;
  const aWins = battle.winner === "more" ? va > vb : va < vb;
  const w = aWins ? a.name : b.name;
  const l = aWins ? b.name : a.name;
  const line = tie ? "Exakt lika. Misstänkt." : battle.verdict[0].replace("{w}", w).replace("{l}", l);
  return (
    <div>
      <div className="text-5xl">{battle.emoji}</div>
      <h2 className="display mt-2 text-[clamp(40px,8vw,84px)]">{battle.title}</h2>
      <div className="mt-6 space-y-4">
        {[
          { p: a, v: va, win: !tie && aWins },
          { p: b, v: vb, win: !tie && !aWins },
        ].map(({ p, v, win }, k) => (
          <div key={k}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="chunk text-xl">
                {p.name} {win && <span className="sticker ml-2 align-middle text-xs">VINNARE</span>}
              </span>
              <span className="display text-3xl">{battle.fmt(v)}</span>
            </div>
            <div className="mt-1 h-6 overflow-hidden rounded-full border-[3px] border-fg">
              <motion.div className="h-full bg-fg" initial={{ width: 0 }} animate={{ width: `${(v / max) * 100}%` }} transition={{ duration: 0.9, delay: 0.15 + k * 0.15, ease: EASE_EXPO }} />
            </div>
          </div>
        ))}
      </div>
      <p className="chunk mt-6 text-xl">{line}</p>
    </div>
  );
}
