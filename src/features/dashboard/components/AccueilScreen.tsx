"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Card, CardTitle } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";

/**
 * Accueil provisoire (administrateur). Les 4 chiffres du jour (RAP-01)
 * arrivent à l'étape 5. Le vendeur n'a pas d'accueil : il arrive sur la vente.
 */
export function AccueilScreen() {
  const t = useTranslations("accueil");
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const isSeller = user !== undefined && !can(user, "reports.read");

  useEffect(() => {
    if (isSeller) router.replace("/vente");
  }, [isSeller, router]);

  if (isSeller) return null;
  return (
    <Card>
      <CardTitle>{t("bonjour", { nom: user?.nom ?? "" })}</CardTitle>
      <p className="mt-2 text-muted-foreground">{t("aVenir")}</p>
    </Card>
  );
}
