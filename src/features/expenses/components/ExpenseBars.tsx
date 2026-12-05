import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { formatGNF } from "@/lib/format";
import type { ExpensesSummary } from "../api/schemas";

/** « Par catégorie » : une barre par catégorie, proportionnelle à la plus grosse ; « Gérer » mène aux catégories. */
export function ExpenseBars({
  categories,
}: {
  categories: ExpensesSummary["parCategorie"];
}) {
  const t = useTranslations("depenses");
  const max = Math.max(1, ...categories.map((category) => category.total));
  return (
    <Card className="mb-4 flex flex-col gap-3 p-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-bold">{t("parCategorie")}</h2>
        <Link href="/depenses/categories" className="press min-h-8 text-sm font-semibold">
          {t("gerer")}
        </Link>
      </div>
      <ul className="flex flex-col gap-2.5">
        {categories.map((category) => (
          <li key={category.categoryId} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-semibold">{category.categorie}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {formatGNF(category.total)}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.max(3, (category.total / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
