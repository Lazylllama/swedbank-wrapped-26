"use client";

import type { ComponentType } from "react";
import type { WrappedBundle } from "@/lib/bundle";
import { SLIDE_IDS, type SlideId } from "@/lib/slides";
import type { SlideProps } from "./kit";
import { InOutSlide, IntroSlide, MonthsSlide, PaydaySlide, TotalSlide } from "./slides/opening";
import { CalendarSlide, CategorySlide, RegularSlide, SignatureSlide, Top5Slide } from "./slides/middle";
import { AwardsSlide, PersonaSlide, PredictionsSlide, RecordsSlide, SubsSlide, SummarySlide, SwishSlide } from "./slides/closing";

export const SLIDES: Record<SlideId, ComponentType<SlideProps>> = {
  intro: IntroSlide,
  total: TotalSlide,
  inout: InOutSlide,
  months: MonthsSlide,
  payday: PaydaySlide,
  category: CategorySlide,
  top5: Top5Slide,
  regular: RegularSlide,
  signature: SignatureSlide,
  calendar: CalendarSlide,
  swish: SwishSlide,
  subs: SubsSlide,
  records: RecordsSlide,
  persona: PersonaSlide,
  awards: AwardsSlide,
  predictions: PredictionsSlide,
  summary: SummarySlide,
};

/** Skip slides the data can't support (no Swish, no salary, ...). */
export function availableSlides(b: WrappedBundle): SlideId[] {
  const s = b.stats;
  return SLIDE_IDS.filter((id) => {
    switch (id) {
      case "payday":
        return s.payday.avgDaysTo50 !== null;
      case "swish":
        return s.swish.sentCount + s.swish.receivedCount >= 3;
      case "subs":
        return s.subscriptions.list.length > 0;
      case "signature":
        return s.signature.filter((x) => x.tag !== "streaming" && x.tag !== "kollektivtrafik").length >= 2;
      case "regular":
        return s.merchants.topByCount.length > 0;
      case "top5":
        return s.merchants.topBySpend.length >= 3;
      case "category":
        return s.categories.filter((c) => c.ore > 0).length >= 2;
      default:
        return true;
    }
  });
}
