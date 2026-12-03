import type { Metadata } from "next";
import { Compare } from "@/components/compare/Compare";

export const metadata: Metadata = { title: "Jämför · Wrapped 26" };

export default function ComparePage() {
  return <Compare />;
}
