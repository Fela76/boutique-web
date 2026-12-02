import Link from "next/link";
import { useTranslations } from "next-intl";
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
      href={`/achats/${purchase.id}`}
      className="flex min-h-16 items-center gap-3 py-3"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {purchase.numero} · {formatDate(purchase.date)}
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {supplierLabel(purchase, t("fournisseurNonPrecise"))} ·{" "}
          {t("produits", { count: purchase.produits })}
        </span>
        <span className="mt-1 flex flex-wrap gap-1.5">
          <StatusBadge tone={PAYMENT_TONES[purchase.statutPaiement]}>
            {t(`paiement.${purchase.statutPaiement}`)}
          </StatusBadge>
          <StatusBadge tone={RECEPTION_TONES[purchase.statutReception]}>
            {t(`reception.${purchase.statutReception}`)}
          </StatusBadge>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className="text-sm font-bold tabular-nums">
          {formatGNF(purchase.totalMarchandise)}
        </span>
        {purchase.resteDu > 0 ? (
          <span className="text-xs font-semibold text-destructive tabular-nums">
            {t("reste", { montant: formatGNF(purchase.resteDu) })}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
