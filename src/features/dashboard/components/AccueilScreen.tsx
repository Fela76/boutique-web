"use client";

import { useTranslations } from "next-intl";
import { Card, CardTitle } from "@/components/ui/card";
import { useCurrentUser } from "@/lib/auth/use-current-user";

/** Accueil provisoire. Les 4 chiffres du jour (RAP-01) arrivent à l'étape 5. */
export function AccueilScreen() {
  const t = useTranslations("accueil");
  const { data: user } = useCurrentUser();
  return (
    <Card>
      <CardTitle>{t("bonjour", { nom: user?.nom ?? "" })}</CardTitle>
      <p className="mt-2 text-muted-foreground">{t("aVenir")}</p>
    </Card>
  );
}
