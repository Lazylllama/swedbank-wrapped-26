import type { Bucket } from "../types";

/**
 * Local merchant knowledge, used before (and without) Claude. Patterns match
 * against the cleaned, uppercased description. Order matters: first hit wins.
 */
export interface MerchantRule {
  re: RegExp;
  name: string;
  bucket: Bucket;
  /** Tags drive the "signature stats" slide. */
  tags?: SignatureTag[];
}

export type SignatureTag = "kaffe" | "systemet" | "snabbmat" | "leverans" | "streaming" | "gaming" | "klarna" | "kollektivtrafik" | "gym" | "taxi";

export const MERCHANT_RULES: MerchantRule[] = [
  { re: /\bICA\s*NARA|ICA NÄRA/, name: "ICA Nära", bucket: "mat" },
  { re: /\bICA\s*MAXI/, name: "ICA Maxi", bucket: "mat" },
  { re: /\bICA\s*KVANTUM/, name: "ICA Kvantum", bucket: "mat" },
  { re: /\bICA\b/, name: "ICA", bucket: "mat" },
  { re: /\bCOOP\b/, name: "Coop", bucket: "mat" },
  { re: /\bWILLYS\b/, name: "Willys", bucket: "mat" },
  { re: /\bLIDL\b/, name: "Lidl", bucket: "mat" },
  { re: /\bHEMKOP|HEMKÖP\b/, name: "Hemköp", bucket: "mat" },
  { re: /\bCITY\s*GROSS\b/, name: "City Gross", bucket: "mat" },
  { re: /\b7.?ELEVEN\b/, name: "7-Eleven", bucket: "fika", tags: ["kaffe"] },
  { re: /\bPRESSBYR/, name: "Pressbyrån", bucket: "fika", tags: ["kaffe"] },
  { re: /\bESPRESSO\s*HOUSE\b/, name: "Espresso House", bucket: "fika", tags: ["kaffe"] },
  { re: /\bWAYNES\b/, name: "Waynes Coffee", bucket: "fika", tags: ["kaffe"] },
  { re: /\bSTARBUCKS\b/, name: "Starbucks", bucket: "fika", tags: ["kaffe"] },
  { re: /\bJOE\s*(&|AND)\s*THE\s*JUICE\b/, name: "Joe & The Juice", bucket: "fika", tags: ["kaffe"] },
  { re: /\bHBO|\bMAX\.COM\b/, name: "Max (HBO)", bucket: "noje", tags: ["streaming"] },
  { re: /\bMAX\s*(HAMB|BURG)|^MAX(?!\.COM)\b/, name: "Max", bucket: "fika", tags: ["snabbmat"] },
  { re: /\bMCDONALDS|MC DONALDS|^MCD/, name: "McDonald's", bucket: "fika", tags: ["snabbmat"] },
  { re: /\bBURGER\s*KING\b/, name: "Burger King", bucket: "fika", tags: ["snabbmat"] },
  { re: /\bSUBWAY\b/, name: "Subway", bucket: "fika", tags: ["snabbmat"] },
  { re: /\bFOODORA\b/, name: "Foodora", bucket: "fika", tags: ["leverans"] },
  { re: /\bWOLT\b/, name: "Wolt", bucket: "fika", tags: ["leverans"] },
  { re: /\bUBER\s*\*?\s*EATS\b/, name: "Uber Eats", bucket: "fika", tags: ["leverans"] },
  { re: /\bSYSTEMBOLAGET\b/, name: "Systembolaget", bucket: "mat", tags: ["systemet"] },
  { re: /\bSL\b|STORSTOCKHOLMS LOKALTRAFIK|SL APP/, name: "SL", bucket: "transport", tags: ["kollektivtrafik"] },
  { re: /\bVASTTRAFIK|VÄSTTRAFIK\b/, name: "Västtrafik", bucket: "transport", tags: ["kollektivtrafik"] },
  { re: /\bSKANETRAFIKEN|SKÅNETRAFIKEN\b/, name: "Skånetrafiken", bucket: "transport", tags: ["kollektivtrafik"] },
  { re: /\bSJ\b|\bSJ AB\b/, name: "SJ", bucket: "resor" },
  { re: /^FLIX(BUS)?\b|\bFLIXBUS\b/, name: "FlixBus", bucket: "resor" },
  { re: /\bUBER\b(?!\s*\*?\s*EATS)/, name: "Uber", bucket: "transport", tags: ["taxi"] },
  { re: /\bBOLT\b/, name: "Bolt", bucket: "transport", tags: ["taxi"] },
  { re: /\bVOI\b|\bLIME\b|\bTIER\b/, name: "Elsparkcykel", bucket: "transport" },
  { re: /\bCIRCLE\s*K|PREEM|\bOKQ8|INGO\b/, name: "Mack", bucket: "transport" },
  { re: /\bSPOTIFY\b/, name: "Spotify", bucket: "noje", tags: ["streaming"] },
  { re: /\bNETFLIX\b/, name: "Netflix", bucket: "noje", tags: ["streaming"] },
  { re: /\bDISNEY\s*PLUS|DISNEYPLUS\b/, name: "Disney+", bucket: "noje", tags: ["streaming"] },
  { re: /\bVIAPLAY\b/, name: "Viaplay", bucket: "noje", tags: ["streaming"] },
  { re: /\bYOUTUBE\s*PREMIUM|GOOGLE\s*\*YOUTUBE/, name: "YouTube Premium", bucket: "noje", tags: ["streaming"] },
  { re: /\bAPPLE\.COM\/BILL|APPLE\s*SERVICES\b/, name: "Apple", bucket: "noje" },
  { re: /\bCLAUDE\.AI|ANTHROPIC\b/, name: "Claude", bucket: "noje" },
  { re: /\bOPENAI|CHATGPT\b/, name: "ChatGPT", bucket: "noje" },
  { re: /\bSF\s*BIO|FILMSTADEN|FILMSTADEN\b/, name: "Filmstaden", bucket: "noje" },
  { re: /\bTICKETMASTER|TICKSTER\b/, name: "Biljetter", bucket: "noje" },
  { re: /STOCKHOLMSM(A|Ä|E)SSAN/, name: "Stockholmsmässan", bucket: "noje" },
  { re: /\bSTEAM(POWERED)?\b|VALVE\b/, name: "Steam", bucket: "spel", tags: ["gaming"] },
  { re: /\bPLAYSTATION|SONY\s*INTERACTIVE\b/, name: "PlayStation", bucket: "spel", tags: ["gaming"] },
  { re: /\bNINTENDO\b/, name: "Nintendo", bucket: "spel", tags: ["gaming"] },
  { re: /\bXBOX|MICROSOFT\s*\*?\s*XBOX\b/, name: "Xbox", bucket: "spel", tags: ["gaming"] },
  { re: /\bRIOT\s*GAMES\b/, name: "Riot Games", bucket: "spel", tags: ["gaming"] },
  { re: /\bKLARNA\b/, name: "Klarna", bucket: "shopping", tags: ["klarna"] },
  { re: /\bH\s*&\s*M\b|\bHM\b/, name: "H&M", bucket: "shopping" },
  { re: /\bZALANDO\b/, name: "Zalando", bucket: "shopping" },
  { re: /\bIKEA\b/, name: "IKEA", bucket: "shopping" },
  { re: /\bCLAS\s*OHLSON\b/, name: "Clas Ohlson", bucket: "shopping" },
  { re: /\bELGIGANTEN\b/, name: "Elgiganten", bucket: "shopping" },
  { re: /\bWEBHALLEN\b/, name: "Webhallen", bucket: "shopping" },
  { re: /\bINET\b/, name: "Inet", bucket: "shopping" },
  { re: /\bAMAZON|AMZN\b/, name: "Amazon", bucket: "shopping" },
  { re: /\bTEMU\b/, name: "Temu", bucket: "shopping" },
  { re: /^NORMAL\b/, name: "Normal", bucket: "shopping" },
  { re: /\bDOLLARSTORE\b|\bDOLLAR STORE\b/, name: "Dollarstore", bucket: "shopping" },
  { re: /\bRUSTA\b/, name: "Rusta", bucket: "shopping" },
  { re: /\bBILTEMA\b/, name: "Biltema", bucket: "shopping" },
  { re: /\bACTION\b/, name: "Action", bucket: "shopping" },
  { re: /\bAPOTEK|APOTEKET|APOTEA|KRONANS\b/, name: "Apotek", bucket: "halsa" },
  { re: /\bSATS\b|FRISKIS|NORDIC\s*WELLNESS|\bGYM\b/, name: "Gymmet", bucket: "halsa", tags: ["gym"] },
  { re: /\bRYANAIR|NORWEGIAN|\bSAS\b|WIZZ/, name: "Flyg", bucket: "resor" },
  { re: /\bAIRBNB|BOOKING\.COM|HOTELS?\b/, name: "Boende på resa", bucket: "resor" },
  { re: /\bHYRA|BOSTAD|HSB|RIKSBYGGEN|HEIMSTADEN\b/, name: "Hyran", bucket: "boende" },
  { re: /\bTELIA|TELE2|TRE\b|HALEBOP|COMVIQ|TELENOR\b/, name: "Mobil & bredband", bucket: "boende" },
  { re: /\bVATTENFALL|E\.?ON|FORTUM|ELLEVIO|TIBBER\b/, name: "El", bucket: "boende" },
  { re: /\bIF\s*SKADE|FOLKSAM|TRYGG-?HANSA|LANSFORSAKRINGAR|LÄNSFÖRSÄKRINGAR\b/, name: "Försäkring", bucket: "boende" },
  { re: /\bCSN\b/, name: "CSN", bucket: "ovrigt" },
];

/** Swedbank expense-control group → bucket. Groups seen in the wild look like ID_ACCOMMODATION. */
export function bucketFromSwedbank(group?: string, name?: string): Bucket | null {
  const g = (group ?? "").toUpperCase();
  const n = (name ?? "").toLowerCase();
  if (/ACCOMMODATION|HOUSING|HOME/.test(g) || /boende|hyra|el\b|bredband|telefoni|försäkring/.test(n)) return "boende";
  if (/FOOD|GROCER/.test(g) || /livsmedel|dagligvar/.test(n)) return "mat";
  if (/RESTAURANT|EAT/.test(g) || /restaurang|café|cafe|fika|snabbmat/.test(n)) return "fika";
  if (/TRANSPORT|VEHICLE|CAR/.test(g) || /kollektiv|bil|drivmedel|taxi|parkering/.test(n)) return "transport";
  if (/LEISURE|ENTERTAIN|CULTURE/.test(g) || /nöje|fritid|streaming|tv, |kultur/.test(n)) return "noje";
  if (/SHOPPING|CLOTH|SHOP/.test(g) || /kläder|shopping|elektronik|hem & inredning/.test(n)) return "shopping";
  if (/HEALTH|BEAUTY|SPORT/.test(g) || /hälsa|apotek|träning|skönhet|vård/.test(n)) return "halsa";
  if (/TRAVEL|VACATION/.test(g) || /resor|semester|flyg|hotell/.test(n)) return "resor";
  return null;
}

/**
 * Numeric `categoryId` on the #47 endpoint. Undocumented: these are the ids
 * observed on real card rows, mapped by what the merchants were. Ids seen on
 * Swish/transfers/interest (268, 302, 304, 213, 229, 4, -2) are deliberately
 * absent, those rows get their bucket from their kind.
 */
const CATEGORY_ID_BUCKET: Record<string, Bucket> = {
  "14": "mat", // ICA, Coop, Lidl
  "71": "fika", // Max
  "84": "fika", // McDonald's
  "202": "fika", // small SumUp food vendors
  "270": "transport", // SL, FlixBus
  "306": "transport", // Västtrafik
  "66": "shopping",
  "113": "shopping", // Elgiganten
};

export function bucketFromCategoryId(id?: string): Bucket | null {
  return (id && CATEGORY_ID_BUCKET[id]) || null;
}

export function matchMerchant(cleaned: string): MerchantRule | null {
  const up = cleaned.toUpperCase();
  for (const rule of MERCHANT_RULES) if (rule.re.test(up)) return rule;
  return null;
}

/**
 * Strip card noise: "K*ICA NARA VASA 1234", "KORTKÖP 260412 PRESSBYRAN T-CENTRALEN",
 * payment-terminal prefixes ("SumUp  *KodzNugg", "ZETTLE_*CAFE", "NYX*Kafe"),
 * trailing dates/refs/store numbers ("Max Burgers 2010", "NORMAL SE0209 S"),
 * "SE" country suffixes.
 */
export function cleanDescription(desc: string): string {
  let s = desc.normalize("NFC").replace(/\s+/g, " ").trim();
  s = s.replace(/^(K\*|KORTKÖP|KORTKOP|KÖP|KOP)\s*/i, "");
  s = s.replace(/^\d{6}\s+/, ""); // yymmdd prefix
  s = s.replace(/^(SUMUP|ZETTLE_?|IZ|SQ|NYX|PAYPAL|SP|PAYEX)\s*\*+\s*/i, "");
  s = s.replace(/\s+SE\d{3,}(\s+\w)?$/i, ""); // "SE0209 S" store codes
  s = s.replace(/\s+\d{4,}$/, ""); // trailing refs / store numbers
  s = s.replace(/\s+(SE|SWE|SVERIGE|KB|AB|AKTIE)$/i, "");
  s = s.replace(/\*+/g, " ").replace(/\s+/g, " ").trim();
  return s;
}

/** Title-case a cleaned description when no merchant rule matched. */
export function prettifyMerchant(cleaned: string): string {
  return cleaned
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => (w.length <= 2 && w !== "ab" ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}
