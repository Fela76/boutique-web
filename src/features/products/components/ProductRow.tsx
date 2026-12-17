import Link from "next/link";
import { useTranslations } from "next-intl";
import { CategoryTile } from "@/components/shared/CategoryTile";
import { PendingMark } from "@/components/shared/PendingMark";
import { StatusBadge, type StatusTone } from "@/components/shared/StatusBadge";
import { formatGNF, formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product, StockState } from "../api/schemas";
import { pluralize } from "../lib/stock-display";
import { productHref } from "@/lib/routes";

export const STOCK_TONES: Record<StockState, StatusTone> = {
  NORMAL: "success",
  FAIBLE: "warning",
  EPUISE: "danger",
  NEGATIF: "danger",
};

/** Deux premières lettres du nom, pour la pastille (pas de photo en V1). */
export function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase();
}

/** Ligne de la liste Produits : pastille, nom, prix et catégorie, stock et état. */
export function ProductRow({ product }: { product: Product }) {
  const t = useTranslations("produits");
  return (
    <Link
      href={productHref(product.id)}
      className={cn(
        "flex min-h-16 items-center gap-3 py-3",
        !product.actif && "opacity-60",
      )}
    >
      <CategoryTile
        categoryId={product.categorie?.id ?? null}
        categoryName={product.categorie?.nom ?? null}
        imageUrl={product.imageUrl ?? null}
        className="size-11 rounded-field"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{product.nom}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {product.prixMin === null
            ? t("prixALaVente")
            : t("prixMinCourt", { montant: formatGNF(product.prixMin) })}{" "}
          · {product.categorie?.nom ?? t("fiche.sansCategorie")}
        </span>
        {product.enAttente === true ? <PendingMark /> : null}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-sm font-bold tabular-nums">
          {formatQuantity(product.stock)} {pluralize(product.unite.nom, product.stock)}
        </span>
        <StatusBadge tone={STOCK_TONES[product.etatStock]}>
          {t(`etat.${product.etatStock}`)}
        </StatusBadge>
      </span>
    </Link>
  );
}
