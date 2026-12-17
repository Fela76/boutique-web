"use client";

import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inSentence } from "@/lib/text/plural";
import { sellsBelowPurchase } from "../lib/form-model";

/** Le prix sous lequel un vendeur ne pourra pas vendre ce produit (RG-26). */
export function MinPriceField({
  unitName,
  error,
  input,
}: {
  unitName: string;
  error: string | null | undefined;
  input: UseFormRegisterReturn<"prixMin">;
}) {
  const t = useTranslations("produits.formulaire");
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="prixMin">
        {t("prixMin", { nom: inSentence(unitName) || t("uniteParDefaut") })}
      </Label>
      <Input
        id="prixMin"
        inputMode="numeric"
        placeholder={t("montantPlaceholder")}
        aria-describedby="prixMin-aide"
        aria-invalid={error !== null && error !== undefined}
        {...input}
      />
      <p id="prixMin-aide" className="text-sm text-muted-foreground">
        {t("prixMinAide")}
      </p>
      <FormError message={error ?? null} />
    </div>
  );
}

/** Prévient, sans bloquer, quand le prix de vente ou le prix minimum est sous le prix d'achat. */
export function MarginWarning({
  prices,
  prixAchat,
}: {
  prices: readonly string[];
  prixAchat: string;
}) {
  const t = useTranslations("produits.formulaire");
  if (!prices.some((prixVente) => sellsBelowPurchase({ prixVente, prixAchat })))
    return null;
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
