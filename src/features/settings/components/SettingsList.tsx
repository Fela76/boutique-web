"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { APP_VERSION } from "@/lib/app-info";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useTextSize } from "@/lib/theme/use-text-size";
import { useTheme } from "@/lib/theme/use-theme";
import { cn } from "@/lib/utils";
import { useBoutique } from "../api/queries";
import { sectionOfPath, visibleSections, type SectionId } from "../lib/sections";

/** La liste des sections : icône, titre, résumé de la valeur actuelle, chevron. */
export function SettingsList() {
  const t = useTranslations("reglages");
  const { data: user } = useCurrentUser();
  const boutique = useBoutique(can(user, "boutique.read"));
  const { preference } = useTheme();
  const { size } = useTextSize();
  const active = sectionOfPath(usePathname());

  const summary: Record<SectionId, string> = {
    profil: user?.nom ?? t("resume.profilVide"),
    boutique: boutique.data?.nom ?? t("resume.boutiqueVide"),
    recu: t("resume.recuLargeur", { mm: boutique.data?.recuLargeurMm ?? 80 }),
    paiements: t("resume.paiements", {
      count: boutique.data?.moyensPaiement.length ?? 3,
    }),
    equipe: t("resume.equipe"),
    apparence: t("resume.apparence", {
      theme: t(
        `apparence.theme.${preference === "system" ? "systeme" : preference === "dark" ? "sombre" : "clair"}`,
      ),
      taille: t(`apparence.texte.${size === "large" ? "grand" : "normal"}`).toLowerCase(),
    }),
    apropos: t("resume.apropos", { version: APP_VERSION }),
  };

  return (
    <nav aria-label={t("liste")}>
      <ul className="divide-y divide-border rounded-card border border-border bg-card px-1.5 shadow-card">
        {visibleSections(user).map(({ id, href, icon: Icon }) => (
          <li key={id}>
            <Link
              href={href}
              aria-current={active === id ? "page" : undefined}
              className={cn(
                "press flex min-h-16 items-center gap-3 rounded-field px-2 py-3 focus-visible:outline-2 focus-visible:outline-primary",
                active === id && "md:bg-muted",
              )}
            >
              <span
                aria-hidden
                className="flex size-7 shrink-0 items-center justify-center text-primary"
              >
                <Icon className="size-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t(`sections.${id}`)}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {summary[id]}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-subtle" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
