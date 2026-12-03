# Wrapped 26

Ditt bankår 2026 som en Spotify Wrapped-story, med en roast skriven av Claude. Hämtar data från Swedbank/Sparbanken via Mobilt BankID (samma metod som [SwedbankJson](https://github.com/walle89/SwedbankJson), portad till TypeScript) eller från en JSON-dump.

> **Inofficiellt hobbyprojekt.** Inte kopplat till, sponsrat av eller godkänt av Swedbank eller Sparbankerna. Använder bankens inofficiella mobil-API. Kör det bara mot ditt eget konto, på din egen dator. Ska aldrig deployas publikt.

## Kom igång

```bash
bun install
```

Logga in mot Anthropic (en gång). Webbläsarinloggning, ingen nyckel att hantera:

```bash
ant auth login
```

Eller lägg en nyckel i `.env.local` (se `.env.example`):

```bash
cp .env.example .env.local
```

Starta (binder bara till 127.0.0.1):

```bash
bun dev
```

Öppna http://127.0.0.1:3000. Utan Anthropic-inloggning funkar allt utom roasten: demon kör på handskrivna fixturtexter och riktig data får neutrala texter.

## Sidor

| Sida | Vad |
| --- | --- |
| `/` | Start: BankID, importera dump, demo. Toggle för Claude och sv/en. |
| `/login` | Mobilt BankID med QR, hämtning med live-progress, ladda ner dump. |
| `/demo` | Ett påhittat men realistiskt 2026 genom hela pipelinen. |
| `/wrapped` | Din story (ligger i sessionStorage, försvinner med fliken). |
| `/wrapped/explore`, `/demo/explore` | Dra-runt-canvas med varje siffra, GRID-läge, sök. |
| `/compare` | Ladda kompisars exportfiler, head-to-head och persona-karusell. |
| `/design` | Hela designsystemet: paletter, typ, rörelse, komponenter, ljud, alla 17 slides levande. |

Story-kontroller: tryck höger/vänster, håll inne för paus, svep, piltangenter, mellanslag, `M` för ljud. Tryck under en slides entré så hoppar allt till slutläget.

## Så flödar datan

```
BankID QR ─┐                                   ┌─> /api/ai (Claude: butiksnamn + persona/texter, cachat i .cache/)
           ├─> RawDump ─> normalize ─> stats ─>┤
Dump-fil ──┘                                   └─> StoryPlayer / Explore / Share / Compare
/demo: seedad generator ─> RawDump (samma form) + fixturtexter
```

1. **Hämtning** (`src/lib/swedbank/`, bara server): AppData (appID + useragent) från `walle89/sbj-resources`, cachat 24 h. BankID QR: `POST identification/bankid/mobile` → poll `GET .../verify` → QR-bilden hämtas om varje poll. Sen `profile/` → `POST profile/{id}` → `engagement/overview` → transaktioner per konto → Swish-detaljer → `PUT identification/logout`.
2. **Normalisering** (`src/lib/normalize/`): belopp som `"-1 759,94"` blir öre, transaktionstyp (kort, Swish, autogiro, lön, egen överföring…), butiksnamn städas, Swedbanks egna kategorier mappas till tio hinkar, dubletter tas bort.
3. **Statistik** (`src/lib/stats/`): allt räknas lokalt och deterministiskt: totalsummor, månader, lönehelgen, topplistor, stamkund, vanor, kalender, Swish, prenumerationer, rekord. `refs.ts` gör en platt lista med färdigformaterade siffror.
4. **Claude** (`src/lib/ai/`): får bara avrundade aggregat och stat-nycklar. Den skriver `{spent}` istället för siffror och appen fyller i värdet, så Claude kan inte hitta på belopp. Strukturerad output med zod-schema, svaren cachas på disk.

### SwedbankJson issue #47

`engagement/transactions/{id}` slutar efter cirka 40 transaktioner. Wrapped 26 använder istället
`engagement/account/{accountId}/transactions?transactionsPerPage=57&page=N` (sidningen funkar bara med **exakt 57**) och följer `links.next.uri` tills den tar slut eller passerar 1 januari. Rader dedupliceras på `uniqueTransactionId`.

Den nya endpointen saknar Swish-namn och meddelanden, och dess id:n funkar inte med `transactionDetails`. Därför listas även den gamla endpointen, Swish-raderna där får sina detaljer, och matchas tillbaka mot nya rader på belopp + beskrivning + närmaste datum (±4 dagar). Det är best effort: äldre Swishar kan sakna namn, statistiken funkar ändå. Se `src/lib/swedbank/paginate.ts` och `enrich-swish.ts`.

Fältnamnen på den nya endpointen är inte dokumenterade, så schemana i `src/lib/dump/schema.ts` är medvetet toleranta. En riktig (avidentifierad) dump gör dem stramare.

## Integritet

- Banksessionen (cookies) ligger bara i serverns minne, dör efter 10 minuter och loggas ut direkt efter hämtningen. Inget bankdata skrivs till disk på servern.
- Dumpen skickas direkt till webbläsaren. Laddar du ner den innehåller den dina transaktioner i klartext, så dela den inte.
- Claude ser aldrig kontonummer, saldon, transaktionslistor, Swish-namn (bara "Person A", "Person B"…) eller Swish-meddelanden (bara emoji-statistik). Se `src/lib/ai/redact.ts`.
- Delningsbilder och kompisexporter innehåller bara persona och sammanställda siffror.
- `.cache/`, `*.dump.json`, `.env*` är gitignorerade.

## Utveckling

```bash
bun test
```

```bash
bun run lint
```

```bash
bun run build
```

Det här är Next.js 16 med Cache Components påslaget: läs `node_modules/next/dist/docs/` innan du ändrar routing eller caching (se `AGENTS.md`).
