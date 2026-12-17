import { inventoryHref } from "@/lib/routes";
import { FileText } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { StatusBadge, type StatusTone } from "@/components/shared/StatusBadge";
import { formatDate, formatGNF } from "@/lib/format";
import type { InventoryStatus, InventorySummary } from "../api/inventory-schemas";

export const INVENTORY_TONES: Record<InventoryStatus, StatusTone> = {
  EN_COURS: "warning",
  VALIDE: "success",
  ABANDONNE: "neutral",
};

/** Ligne de l'historique : numéro et date, produits comptés et auteur, valeur des écarts et état. */
export function InventoryRow({ inventory }: { inventory: InventorySummary }) {
  const t = useTranslations("stock.inventaires");
  return (
    <Link
      href={inventoryHref(inventory.id)}
      className="flex min-h-16 items-center gap-3 py-3"
    >
      <span
        aria-hidden
        className="flex size-11 shrink-0 items-center justify-center rounded-field bg-muted text-primary"
      >
        <FileText className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {inventory.numero || t("sansNumero")} · {formatDate(inventory.createdAt)}
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {t("produits", { count: inventory.produits })} · {inventory.creePar}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {inventory.valeurEcart !== null ? (
          <span
            className={`text-sm font-bold tabular-nums ${inventory.valeurEcart < 0 ? "text-destructive" : ""}`}
          >
            {formatGNF(inventory.valeurEcart)}
          </span>
        ) : null}
        <StatusBadge tone={INVENTORY_TONES[inventory.statut]}>
          {t(`statut.${inventory.statut}`)}
        </StatusBadge>
      </span>
    </Link>
  );
}
