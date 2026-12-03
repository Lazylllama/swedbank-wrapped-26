export const SLIDE_IDS = [
  "intro",
  "total",
  "inout",
  "months",
  "payday",
  "category",
  "top5",
  "regular",
  "signature",
  "calendar",
  "swish",
  "subs",
  "records",
  "persona",
  "awards",
  "predictions",
  "summary",
] as const;
export type SlideId = (typeof SLIDE_IDS)[number];

export const PALETTES = ["ember", "acid", "bubblegum", "cobalt", "mint", "blood", "lilac", "tomato", "ink", "cream"] as const;
export type Palette = (typeof PALETTES)[number];

/** Default palette per slide. Neighbouring slides never share one. */
export const SLIDE_PALETTE: Record<SlideId, Palette> = {
  intro: "ink",
  total: "ember",
  inout: "cobalt",
  months: "acid",
  payday: "bubblegum",
  category: "mint",
  top5: "tomato",
  regular: "lilac",
  signature: "acid",
  calendar: "ink",
  swish: "bubblegum",
  subs: "cream",
  records: "cobalt",
  persona: "blood",
  awards: "ember",
  predictions: "lilac",
  summary: "ink",
};

/** Seconds each slide stays before auto-advancing. */
export const SLIDE_DURATION: Record<SlideId, number> = {
  intro: 6,
  total: 7,
  inout: 7,
  months: 8,
  payday: 8,
  category: 8,
  top5: 9,
  regular: 7,
  signature: 9,
  calendar: 9,
  swish: 9,
  subs: 9,
  records: 9,
  persona: 12,
  awards: 11,
  predictions: 10,
  summary: 0, // stays until the user acts
};
