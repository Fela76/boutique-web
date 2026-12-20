"use client";

import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { sellsBelowPurchase } from "../lib/form-model";

/** Prévient, sans bloquer, quand le prix minimum est sous le prix d'achat. */
export function MarginWarning({
  prices,
  prixAchat,
}: {
  prices: readonly string[];
  prixAchat: string;
}) {
  const t = useTranslations("produits.formulaire");
  if (!prices.some((prix) => sellsBelowPurchase({ prix, prixAchat }))) return null;
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-card bg-warning-muted p-3 text-sm text-warning"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      {t("avertissementMarge")}
    </p>
  );
}
