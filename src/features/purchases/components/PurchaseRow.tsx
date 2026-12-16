import { purchaseHref } from "@/lib/routes";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { PendingMark } from "@/components/shared/PendingMark";
import { StatusBadge, type StatusTone } from "@/components/shared/StatusBadge";
import { formatDate, formatGNF } from "@/lib/format";
import type { PurchaseSummary } from "../api/schemas";

export const PAYMENT_TONES = {
  PAYE: "success",
  PARTIEL: "warning",
  NON_PAYE: "danger",
} as const satisfies Record<PurchaseSummary["statutPaiement"], StatusTone>;

export const RECEPTION_TONES = {
  RECU: "success",
  PARTIEL: "warning",
  EN_ATTENTE: "neutral",
} as const satisfies Record<PurchaseSummary["statutReception"], StatusTone>;

/** Le nom à afficher : la fiche, le nom libre, ou « Fournisseur non précisé » (RG-23). */
export function supplierLabel(
  purchase: Pick<PurchaseSummary, "fournisseur" | "fournisseurLibre">,
  fallback: string,
): string {
  return purchase.fournisseur?.nom ?? purchase.fournisseurLibre ?? fallback;
}

/** Ligne de la liste Achats : numéro et date, fournisseur, total, états de paiement et de réception. */
export function PurchaseRow({ purchase }: { purchase: PurchaseSummary }) {
  const t = useTranslations("achats");
  return (
    <Link
      href={purchaseHref(purchase.id)}
      className="flex min-h-16 items-center gap-3 py-3"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate text-base font-bold">
            {supplierLabel(purchase, t("fournisseurNonPrecise"))}
          </span>
          <span className="shrink-0 text-base font-bold tabular-nums">
            {formatGNF(purchase.totalMarchandise)}
          </span>
        </span>
        <span className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground">
          <span className="truncate">{t("produits", { count: purchase.produits })}</span>
          {purchase.resteDu > 0 ? (
            <span className="shrink-0 text-xs font-semibold text-destructive tabular-nums">
              {t("reste", { montant: formatGNF(purchase.resteDu) })}
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-xs text-subtle">
            {purchase.numero === "" ? "" : `${purchase.numero} · `}
            {formatDate(purchase.date)}
          </span>
          <span className="flex shrink-0 gap-1.5">
            <StatusBadge tone={RECEPTION_TONES[purchase.statutReception]}>
              {t(`reception.${purchase.statutReception}`)}
            </StatusBadge>
            <StatusBadge tone={PAYMENT_TONES[purchase.statutPaiement]}>
              {t(`paiement.${purchase.statutPaiement}`)}
            </StatusBadge>
          </span>
        </span>
        {purchase.enAttente === true ? <PendingMark /> : null}
      </span>
    </Link>
  );
}
