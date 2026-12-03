import type { Metadata } from "next";
import { LoginClient } from "./LoginClient";

export const metadata: Metadata = { title: "Logga in · Wrapped 26" };

export default function LoginPage() {
  return <LoginClient />;
}
