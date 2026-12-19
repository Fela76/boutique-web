"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { SECTIONS, type SectionId } from "../lib/sections";

/**
 * Le haut d'une section : flèche retour sur téléphone, simple titre dans la colonne de droite
 * ailleurs. Une section réservée à l'administrateur ne s'ouvre pas pour un vendeur, même par
 * son adresse (l'API recontrôle de toute façon les droits).
 */
export function SectionFrame({
  section,
  title,
  children,
}: {
  section: SectionId;
  title: string;
  children: ReactNode;
}) {
  const t = useTranslations("reglages");
  const { data: user } = useCurrentUser();
  const allowed = SECTIONS.find((s) => s.id === section)?.visible(user) ?? false;
  return (
    <section aria-label={title} className="flex flex-col gap-3.5 pb-24 md:pb-4">
      <div className="md:hidden">
        <ScreenHeader title={title} backHref="/reglages" />
      </div>
      <h2 className="hidden text-xl font-extrabold md:block">{title}</h2>
      {user === undefined ? null : allowed ? (
        children
      ) : (
        <p
          role="alert"
          className="rounded-card border border-border bg-card p-4 text-muted-foreground"
        >
          {t("reserve")}
        </p>
      )}
    </section>
  );
}
