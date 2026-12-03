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

Raderna från den nya endpointen ser annorlunda ut än de gamla: ingen `description` utan `text`, `dateFormatted`, `amount` som tal i kronor, en numerisk `categoryId` och `parsedData: [{key, value}]` med bl.a. `TransCode`, `BookedDate`, `MerchantName`, `SwishToName`/`SwishFromName`. All läsning av råa rader går genom `src/lib/normalize/raw.ts`, så båda formaten funkar. Några TransCodes som används: `261` kortköp, `255`/`256` Swish in/ut, `663` Swish till företag (räknas som köp), `552` överföring, `874` inbetalning från utlandet, `197` sparränta.

`links.next.uri` kommer som `/v5/...` och ska lösas mot `/TDE_DAP_Portal_REST_WEB/api`, inte mot värden. Om en länksida ändå blir tom provas den konstruerade `page=N`-URL:en innan sidningen ger upp. Varje sida loggas i `meta.pageLog` i dumpen.

Saknar Swish-rader namn hämtas den gamla endpointen, och Swish-detaljer matchas tillbaka på belopp + beskrivning + närmaste datum (±4 dagar). Best effort.

Telefonnummer, kortnummer och referenser (`SwishToNumber`, `SwishFromNumber`, `CardNumber`, `ReferenceId`, `MatchReservationId`) tas bort redan vid hämtningen.

Ser något konstigt ut: ladda ner **felsökningsfilen** efter inloggningen (eller vid fel i importen). Den har samma struktur, datum och sidlogg men alla texter maskade, så den går att dela.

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
