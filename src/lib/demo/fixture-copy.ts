import type { WrappedCopy } from "../ai/schemas";

/**
 * Hand-written stand-in for Claude's output so /demo works with no API
 * credentials. Same schema, same {statKey} token rules as the real thing.
 */
export const DEMO_COPY: WrappedCopy = {
  persona: {
    adjective: "LÖNEHELGS-",
    noun: "MILJONÄREN",
    emoji: "🍾",
    tagline: "Rik i tre dagar i månaden, filosof resten. Banken har sett allt.",
    why: [
      "{payday72h} borta på 72 timmar efter varje lön",
      "{sig_systemet} besök på Systembolaget, nästan alltid på helgen",
      "{sig_kaffe} kaffeköp, varav de flesta före klockan nio",
    ],
  },
  flex: { statRef: "saved", line: "Du sparade faktiskt. Vi är lika chockade." },
  grind: { statRef: "sig_leveransKr", line: "Foodora-budet vet var nyckeln ligger." },
  slides: {
    intro: { headline: "Ditt 2026 i kronor", sub: "Vi har gått igenom {txnCount} transaktioner. Du kanske vill sätta dig.", roast: "Det här blir obekvämt." },
    total: { headline: "Så mycket försvann", sub: "Det blir {perDay} om dagen. Varje dag. Även söndagar.", roast: "Pengarna gick inte. De sprang." },
    inout: { headline: "In. Ut. Typ samma.", sub: "In kom {income}, ut gick {spent}.", roast: "Nollsummespel, fast spelet är ditt liv." },
    months: { headline: "{worstMonth} gick sönder", sub: "{worstMonthSpent} på en månad. {calmestMonth} var lugnast.", roast: "Vi pratar inte om {worstMonth}." },
    payday: { headline: "Lönehelgen är verklig", sub: "Efter {paydayDays} var halva månadens pengar borta.", roast: "Lönen landar, du lyfter." },
    category: { headline: "Här tog det vägen", sub: "{cat1} åt {cat1Share} av allt du lade.", roast: "Hyran är inte en hobby, men du behandlar den som en." },
    top5: { headline: "Dina topp 5", sub: "{top1Name} fick {top1Spent} av dig i år.", roast: "{top1Name} borde skicka julkort." },
    regular: { headline: "Stamkund deluxe", sub: "{regularVisits} hos {regularName}. {loyaltyWeeks} i rad som längst.", roast: "Personalen vet ditt namn. Och din beställning. Och dina problem." },
    signature: { headline: "Din signaturstil", sub: "{sig_kaffe} kaffe och {sig_leverans} hemleveranser.", roast: "Kaffe in, Foodora ut. Cirkeln är sluten." },
    calendar: { headline: "Ditt år, dag för dag", sub: "{topWeekday} var din dyraste dag. Längsta pausen: {noSpendStreak}.", roast: "{noSpendStreak} utan köp. Var du sjuk eller bara utlåst?" },
    swish: { headline: "Swish-livet", sub: "{swishSent} swishar ut, {swishReceived} in. {swishTop} toppar listan.", roast: "{swishTop} har ett Excel-ark om dig. Lita på det." },
    subs: { headline: "Prenumerations­högen", sub: "{subsCount} prenumerationer, {subsYearly} om året.", roast: "Du betalar för att glömma att du betalar." },
    records: { headline: "Årets rekord", sub: "Största köpet: {biggest} hos {biggestName}. Minsta: {smallest}.", roast: "{smallest}. Vad köper man för det? Vi vill veta." },
    predictions: { headline: "Spådomar för 2027", sub: "Baserat på data. Och lite elakhet.", roast: "Kom ihåg att vi sa det." },
    summary: { headline: "Det var ditt 2026", sub: "Dela, jämför, skäms lite. I den ordningen.", roast: "Vi ses nästa december." },
  },
  categoryNicknames: [
    { bucket: "boende", nickname: "Hyresvärdens pensionsfond" },
    { bucket: "mat", nickname: "Kylskåpsterapi" },
    { bucket: "fika", nickname: "Koffein & kebab" },
    { bucket: "shopping", nickname: "Varukorgsadrenalin" },
    { bucket: "transport", nickname: "SL-sponsring" },
    { bucket: "noje", nickname: "Streamingabonnemangsmuseet" },
    { bucket: "halsa", nickname: "Gymmet du betalar för" },
    { bucket: "spel", nickname: "Steam-rean-offer" },
    { bucket: "resor", nickname: "Tapas-flykten" },
    { bucket: "ovrigt", nickname: "Mysterielådan" },
  ],
  awards: [
    { title: "Pressbyrån-ambassadör", emoji: "☕", statRef: "sig_kaffe", line: "Kaffe som personlighet." },
    { title: "Fredagsbolagets VIP", emoji: "🍷", statRef: "sig_systemet", line: "Kassapersonalen hälsar." },
    { title: "Nattugglan", emoji: "🦉", statRef: "swishLateNight", line: "Swishar efter midnatt. Taxi hem, antar vi." },
    { title: "Kaosdagen", emoji: "🌪️", statRef: "busiestDayCount", line: "En dag, sju butiker, noll ånger." },
    { title: "Dyraste impulsen", emoji: "🖥️", statRef: "biggest", line: "Grafikkortet. Vi vet." },
  ],
  predictions: [
    "Du kommer säga upp {subsCount} prenumerationer i januari. Och teckna två nya i februari.",
    "{top1Name} öppnar en kassa i ditt namn.",
    "Du sparar mer 2027. Säger du. Varje år.",
  ],
  suspiciousSub: "Gymmet",
  shareCaption: "Min Swedbank Wrapped 2026 är ute och jag vill inte prata om det 🍾",
};
