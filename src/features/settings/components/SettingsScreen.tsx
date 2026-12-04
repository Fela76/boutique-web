"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { Card, CardTitle } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { ThemeChoice } from "./ThemeChoice";

const LINK_CLASS =
  "press flex min-h-12 items-center justify-between rounded-[15px] bg-muted px-4 font-semibold";

/** Réglages : apparence (clair / sombre) pour tous, compte et utilisateurs selon le rôle. */
export function SettingsScreen() {
  const t = useTranslations("reglages");
  const { data: user } = useCurrentUser();

  return (
    <>
      <ScreenHeader title={t("titre")} />
      <div className="flex flex-col gap-4">
        <Card>
          <CardTitle>{t("apparence")}</CardTitle>
          <ThemeChoice />
        </Card>
        <Card>
          <CardTitle>{t("compte")}</CardTitle>
          <div className="mt-3 flex flex-col gap-2">
            <Link href="/changer-mot-de-passe" className={LINK_CLASS}>
              {t("changerMotDePasse")}
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
            {can(user, "users.manage") ? (
              <Link href="/reglages/utilisateurs" className={LINK_CLASS}>
                {t("utilisateurs")}
                <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
              </Link>
            ) : null}
          </div>
        </Card>
      </div>
    </>
  );
}
