"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { isApiError } from "@/lib/api/errors";
import { keys } from "@/lib/api/query-keys";
import { purchaseHref } from "@/lib/routes";
import { fetchProductToBuy, usePurchase } from "../api/queries";
import type { PurchaseDetail } from "../api/schemas";
import { newLine, type LineDraft } from "../lib/purchase-draft";
import { PurchaseEditForm } from "./PurchaseEditForm";

/** Un achat pas encore reçu peut encore changer (ACH-06). */
export function isEditable(purchase: PurchaseDetail): boolean {
  return purchase.receptions.length === 0 && purchase.enAttente !== true;
}

async function draftsOf(purchase: PurchaseDetail): Promise<LineDraft[]> {
  return Promise.all(
    purchase.lignes.map(async (line) => {
      const { product, packagings } = await fetchProductToBuy(line.productId);
      const packaging =
        line.conditionnement === null
          ? null
          : (packagings.find(
              (p) =>
                p.nom === line.conditionnement &&
                p.quantiteBase === line.quantiteBaseParCond,
            ) ?? null);
      const perPack = line.nbConditionnements > 0 ? line.nbConditionnements : 1;
      return newLine(product, packagings, {
        packagingId: packaging?.id ?? null,
        nb: String(line.nbConditionnements),
        cout: String(Math.round(line.coutTotal / perPack)),
      });
    }),
  );
}

/** « Modifier l'achat » : seulement tant que rien n'est reçu. */
export function PurchaseEditScreen({ id }: { id: string }) {
  const t = useTranslations("achats.modifier");
  const purchase = usePurchase(id);
  const drafts = useQuery({
    queryKey: keys.purchases.editDrafts(id, purchase.data?.lignes.length ?? 0),
    enabled: purchase.data !== undefined,
    staleTime: 0,
    gcTime: 0,
    queryFn: () => (purchase.data === undefined ? [] : draftsOf(purchase.data)),
  });
  const back = purchaseHref(id);

  if (purchase.isPending || (purchase.isSuccess && drafts.isPending)) {
    return (
      <div
        role="status"
        aria-label={t("chargement")}
        className="h-48 animate-pulse rounded-card bg-muted"
      />
    );
  }
  if (purchase.isError || drafts.isError || drafts.data === undefined) {
    const notFound = isApiError(purchase.error) && purchase.error.status === 404;
    return (
      <>
        <ScreenHeader title={t("titre")} backHref="/achats" />
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreur")}
        </p>
      </>
    );
  }
  if (!isEditable(purchase.data)) {
    return (
      <>
        <ScreenHeader title={t("titre")} backHref={back} />
        <p role="alert" className="text-destructive">
          {t("plusModifiable")}
        </p>
      </>
    );
  }
  return (
    <>
      <ScreenHeader title={t("titre")} subtitle={purchase.data.numero} closeHref={back} />
      <PurchaseEditForm purchase={purchase.data} initialLines={drafts.data} />
    </>
  );
}
