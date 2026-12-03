import type { Metadata } from "next";
import { WrappedClient } from "./WrappedClient";

export const metadata: Metadata = { title: "Ditt Wrapped · Wrapped 26" };

export default function WrappedPage() {
  return <WrappedClient />;
}
