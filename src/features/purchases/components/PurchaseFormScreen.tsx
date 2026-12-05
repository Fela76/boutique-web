"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { parseAsArrayOf, parseAsString, useQueryStates } from "nuqs";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { keys } from "@/lib/api/query-keys";
import { fetchProductToBuy } from "../api/queries";
import { newLine, suggestedCost, type LineDraft } from "../lib/purchase-draft";
import { PurchaseForm } from "./PurchaseForm";

/**
 * Une ligne préremplie, `productId~packagingId~quantité` : c'est ce que « Créer
 * l'achat » (écran À commander) met dans l'adresse. Le conditionnement est vide
 * pour l'unité de base.
 */
export function parsePrefill(
  entry: string,
): { productId: string; packagingId: string | null; nb: string } | null {
  const [productId, packagingId, nb] = entry.split("~");
  if (productId === undefined || productId === "" || nb === undefined || nb === "") {
    return null;
  }
  return {
    productId,
    packagingId: packagingId === undefined || packagingId === "" ? null : packagingId,
    nb,
  };
}

/** Écran « Nouvel achat », éventuellement prérempli depuis « À commander » (`?fournisseur=` et `?l=`). */
export function PurchaseFormScreen() {
  const t = useTranslations("achats.formulaire");
  const [params] = useQueryStates({
    fournisseur: parseAsString,
    l: parseAsArrayOf(parseAsString).withDefault([]),
  });
  const entries = params.l.flatMap((entry) => parsePrefill(entry) ?? []);

  const prefill = useQuery({
    queryKey: keys.purchases.prefill(params.l),
    enabled: entries.length > 0,
    staleTime: Infinity,
    queryFn: async (): Promise<LineDraft[]> =>
      Promise.all(
        entries.map(async (entry) => {
          const { product, packagings } = await fetchProductToBuy(entry.productId);
          const packaging = packagings.find((p) => p.id === entry.packagingId) ?? null;
          const cost = suggestedCost(product, packaging?.quantiteBase ?? 1);
          return newLine(product, packagings, {
            packagingId: packaging?.id ?? null,
            nb: entry.nb,
            cout: cost === null ? "" : String(cost),
          });
        }),
      ),
  });

  const header = <ScreenHeader title={t("titre")} closeHref="/achats" />;
  if (entries.length > 0 && prefill.isPending) {
    return (
      <>
        {header}
        <div
          role="status"
          aria-label={t("chargement")}
          className="h-48 animate-pulse rounded-card bg-muted"
        />
      </>
    );
  }
  return (
    <>
      {header}
      {prefill.isError ? (
        <p role="alert" className="mb-3 text-destructive">
          {t("erreurPrerempli")}
        </p>
      ) : null}
      <PurchaseForm
        initialLines={prefill.data ?? []}
        initialSupplierId={params.fournisseur}
      />
    </>
  );
}
