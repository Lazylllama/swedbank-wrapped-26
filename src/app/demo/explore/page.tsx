import type { Metadata } from "next";
import { ExploreClient } from "../../wrapped/explore/ExploreClient";

export const metadata: Metadata = { title: "Utforska demo · Wrapped 26" };

export default function DemoExplorePage() {
  return <ExploreClient demo />;
}
