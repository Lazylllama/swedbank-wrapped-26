import type { Metadata } from "next";
import { ExploreClient } from "./ExploreClient";

export const metadata: Metadata = { title: "Utforska · Wrapped 26" };

export default function ExplorePage() {
  return <ExploreClient />;
}
