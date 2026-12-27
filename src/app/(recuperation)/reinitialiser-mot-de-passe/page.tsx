import type { Metadata } from "next";
import { ResetPasswordScreen } from "@/features/auth/components/ResetPasswordScreen";

// Le lien porte un secret : jamais d'adresse de page transmise à un autre site, jamais indexé.
export const metadata: Metadata = {
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function ReinitialiserMotDePassePage() {
  return <ResetPasswordScreen />;
}
