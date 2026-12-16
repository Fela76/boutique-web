import Link from "next/link";
import { useTranslations } from "next-intl";
import { CategoryTile } from "@/components/shared/CategoryTile";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatDate, formatQuantity } from "@/lib/format";
import type { StockItem } from "../api/schemas";
import { pluralizeUnit } from "../lib/movement-display";
import { describeInPackagings, STATE_TONES } from "../lib/stock-display";
import { productHref } from "@/lib/routes";

/** Deux premières lettres du nom, pour la pastille (pas de photo en V1). */
export function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase();
}

/** Ligne de l'écran Stock : nom, équivalent en cartons, seuil, péremption, stock et état. */
export function StockRow({ item }: { item: StockItem }) {
  const t = useTranslations("stock.ecran");
  const equivalent = describeInPackagings(
    item.stock,
    item.unite.nom,
    item.conditionnements,
  );
  const details = [equivalent, t("seuil", { seuil: formatQuantity(item.seuilAlerte) })]
    .filter((part): part is string => part !== null)
    .join(" · ");

  return (
    <Link
      href={productHref(item.productId)}
      className="flex min-h-16 items-center gap-3 py-3"
    >
      <CategoryTile
        categoryId={item.categorie?.id ?? null}
        categoryName={item.categorie?.nom ?? null}
        imageUrl={item.imageUrl ?? null}
        className="size-11 rounded-field"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{item.nom}</span>
        <span className="block truncate text-sm text-muted-foreground">{details}</span>
        {item.bientotPerime && item.datePeremption !== null ? (
          <span className="block truncate text-xs font-semibold text-warning">
            {t("perime", { date: formatDate(item.datePeremption) })}
          </span>
        ) : null}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-sm font-bold tabular-nums">
          {formatQuantity(item.stock)} {pluralizeUnit(item.unite.nom, item.stock)}
        </span>
        <StatusBadge tone={STATE_TONES[item.etat]}>{t(`etat.${item.etat}`)}</StatusBadge>
      </span>
    </Link>
  );
}
