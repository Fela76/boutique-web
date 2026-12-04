import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { formatGNF } from "@/lib/format";
import type { StockSummary } from "../api/schemas";

/** « Par catégorie » : la valeur du stock de chaque catégorie, barre proportionnelle à la plus grosse. */
export function CategoryBars({
  categories,
}: {
  categories: StockSummary["parCategorie"];
}) {
  const t = useTranslations("stock.ecran");
  const max = Math.max(1, ...categories.map((category) => category.valeur));
  if (categories.length === 0) return null;

  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="text-base font-bold">{t("parCategorie")}</h2>
      <ul className="flex flex-col gap-3">
        {categories.map((category) => (
          <li
            key={category.categoryId ?? "sans-categorie"}
            className="flex flex-col gap-1.5"
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-semibold">{category.nom}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {formatGNF(category.valeur)}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.max(3, (category.valeur / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
