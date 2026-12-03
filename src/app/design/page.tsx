import type { Metadata } from "next";
import { DesignClient } from "./DesignClient";

export const metadata: Metadata = { title: "Designsystem · Wrapped 26" };

export default function DesignPage() {
  return <DesignClient />;
}
