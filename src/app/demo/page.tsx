import type { Metadata } from "next";
import { DemoClient } from "./DemoClient";

export const metadata: Metadata = { title: "Demo · Wrapped 26" };

export default function DemoPage() {
  return <DemoClient />;
}
