"use client";

import { purchaseHref } from "@/lib/routes";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { StatusBadge, type StatusTone } from "@/components/shared/StatusBadge";
import { formatDate, formatGNF } from "@/lib/format";
import { useSupplierPurchases } from "../api/queries";

const PAYMENT_TONES: Record<"PAYE" | "PARTIEL" | "NON_PAYE", StatusTone> = {
  PAYE: "success",
  PARTIEL: "warning",
  NON_PAYE: "danger",
};
const RECEPTION_TONES: Record<"EN_ATTENTE" | "PARTIEL" | "RECU", StatusTone> = {
  RECU: "success",
  PARTIEL: "warning",
  EN_ATTENTE: "neutral",
};

/** « Achats · 2 achats » de la fiche : une carte par achat, le plus récent d'abord. */
export function SupplierPurchases({ supplierId }: { supplierId: string }) {
  const t = useTranslations("fournisseurs.fiche");
  const tPurchases = useTranslations("achats");
  const purchases = useSupplierPurchases(supplierId);

  if (purchases.data === undefined || purchases.data.items.length === 0) return null;
  return (
    <section aria-labelledby="achats-fournisseur" className="flex flex-col gap-2.5">
      <h2 id="achats-fournisseur" className="px-1 text-base font-bold">
        {t("mesAchats", { count: purchases.data.meta.total })}
      </h2>
      {purchases.data.items.map((purchase) => (
        <Link
          key={purchase.id}
          href={purchaseHref(purchase.id)}
          className="press flex flex-col gap-1 rounded-card border border-border bg-card p-3.5 shadow-card"
        >
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-base font-bold">{purchase.numero}</span>
            <span className="text-base font-bold tabular-nums">
              {formatGNF(purchase.totalMarchandise)}
            </span>
          </span>
          <span className="text-sm text-muted-foreground">
            {t("produits", { count: purchase.produits })}
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className="text-xs text-subtle">{formatDate(purchase.date)}</span>
            <span className="flex gap-1.5">
              <StatusBadge tone={RECEPTION_TONES[purchase.statutReception]}>
                {tPurchases(`reception.${purchase.statutReception}`)}
              </StatusBadge>
              <StatusBadge tone={PAYMENT_TONES[purchase.statutPaiement]}>
                {tPurchases(`paiement.${purchase.statutPaiement}`)}
              </StatusBadge>
            </span>
          </span>
        </Link>
      ))}
    </section>
  );
}
