"use client";

import { Mail } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useRecoveryEmail } from "@/lib/auth/recovery-email";

/**
 * Rappel discret sur l'accueil du patron tant qu'il n'a pas d'e-mail vérifié : sans lui, personne
 * ne peut l'aider s'il oublie son mot de passe. Rien pour un vendeur, rien tant que l'état se charge.
 */
export function RecoveryEmailReminder() {
  const t = useTranslations("accueil.rappelEmail");
  const { data: user } = useCurrentUser();
  const { data } = useRecoveryEmail(user?.role === "ADMIN");
  if (user?.role !== "ADMIN" || data === undefined || data.email !== null) return null;
  return (
    <Link
      href="/reglages/profil"
      className="press mb-4 flex min-h-11 items-center gap-3 rounded-card border border-border bg-card p-3 shadow-card"
    >
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"
      >
        <Mail className="size-5" />
      </span>
      <span className="min-w-0 flex-1 text-sm font-semibold">{t("texte")}</span>
      <span className="shrink-0 text-sm font-bold text-primary">{t("action")}</span>
    </Link>
  );
}
