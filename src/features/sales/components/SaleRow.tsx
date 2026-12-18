import { Check, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatGNF, formatTime } from "@/lib/format";
import type { SaleListItem } from "../api/schemas";
import { saleHref } from "@/lib/routes";
import { repaymentView } from "../lib/repayments";

/** Une vente dans une liste : heure et numéro, montant, résumé, état (Ventes du jour et Historique). */
export function SaleRow({ sale }: { sale: SaleListItem }) {
  const t = useTranslations("ventesJour");
  const repayment = repaymentView(sale);
  return (
    <Link
      href={saleHref(sale.id)}
      className={`flex min-h-16 items-center gap-3 py-3 ${sale.statut === "ANNULEE" ? "opacity-60" : ""}`}
    >
      <span className="w-[60px] shrink-0">
        <span className="block font-bold tabular-nums">
          {formatTime(sale.occurredAt)}
        </span>
        <span className="block truncate font-mono text-[11px] text-subtle">
          {sale.numero}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate font-bold tabular-nums ${sale.statut === "ANNULEE" ? "line-through" : ""}`}
        >
          {formatGNF(sale.total)}
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {[t("articles", { count: sale.articles }), sale.client ?? sale.vendeur].join(
            " · ",
          )}
        </span>
      </span>
      <span className="shrink-0">
        {sale.statut === "ANNULEE" ? (
          <StatusBadge tone="neutral">
            <X className="mr-1 size-3.5" aria-hidden />
            {t("annulee")}
          </StatusBadge>
        ) : repayment.soldee ? (
          <StatusBadge tone="success">
            <Check className="mr-1 size-3.5" aria-hidden />
            {t("soldee")}
          </StatusBadge>
        ) : sale.resteDu > 0 ? (
          <StatusBadge tone="warning">
            {t("credit", { montant: formatGNF(repayment.reste) })}
          </StatusBadge>
        ) : (
          <StatusBadge tone="success">
            <Check className="mr-1 size-3.5" aria-hidden />
            {t("synchronisee")}
          </StatusBadge>
        )}
      </span>
    </Link>
  );
}
