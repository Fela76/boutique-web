"use client";

import { LayoutGrid, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CategoryTile } from "@/components/shared/CategoryTile";
import { formatGNF } from "@/lib/format";
import type { CatalogEntry, CatalogIndex } from "@/lib/offline/catalog-index";
import { cn } from "@/lib/utils";
import type { Choose } from "./ProductPicker";

const GRID_SIZE = 30;

/**
 * « Ajout rapide » : puces de catégories puis grille de produits. Un appui ajoute
 * un article ; la pastille sombre dit combien il y en a déjà dans le panier.
 */
export function QuickAdd({
  index,
  inCart,
  onChoose,
}: {
  index: CatalogIndex;
  /** Quantité déjà au panier par produit (toutes unités confondues). */
  inCart: ReadonlyMap<string, number>;
  onChoose: Choose;
}) {
  const t = useTranslations("vente");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const categories = index.categoriesInUse();
  const items = index.query({
    sortBy: "nom",
    take: GRID_SIZE,
    ...(categoryId === null ? {} : { categoryId }),
  }).items;

  return (
    <section aria-labelledby="ajout-rapide" className="flex flex-col gap-2.5">
      <h2 id="ajout-rapide" className="text-base font-bold">
        {t("ajoutRapide")}
      </h2>
      <div
        role="group"
        aria-label={t("categories")}
        className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-2 pt-0.5 [scrollbar-width:none] md:mx-0 md:px-0"
      >
        <CategoryChip
          label={t("toutes")}
          selected={categoryId === null}
          onSelect={() => setCategoryId(null)}
          tile={
            <span
              aria-hidden
              className="flex size-10 items-center justify-center rounded-field bg-muted"
            >
              <LayoutGrid className="size-5" />
            </span>
          }
        />
        {categories.map((category) => (
          <CategoryChip
            key={category.id}
            label={category.nom}
            selected={categoryId === category.id}
            onSelect={() => setCategoryId(category.id)}
            tile={
              <CategoryTile
                categoryId={category.id}
                categoryName={category.nom}
                className="size-10 rounded-field"
              />
            }
          />
        ))}
      </div>

      <ul className="grid grid-cols-2 gap-2.5 min-[360px]:grid-cols-3 md:grid-cols-2 lg:grid-cols-3">
        {items.map((entry) => (
          <ProductCard
            key={entry.product.id}
            entry={entry}
            categoryName={
              entry.product.categoryId === null
                ? null
                : (index.category(entry.product.categoryId)?.nom ?? null)
            }
            count={inCart.get(entry.product.id) ?? 0}
            onChoose={onChoose}
          />
        ))}
      </ul>
    </section>
  );
}

function CategoryChip({
  label,
  selected,
  onSelect,
  tile,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
  tile: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "press flex w-[76px] shrink-0 flex-col items-center gap-1.5 rounded-card border-2 px-0.5 pb-1.5 pt-1 transition-colors",
        selected ? "border-primary" : "border-transparent",
      )}
    >
      {tile}
      <span className="w-full truncate px-1 text-center text-[11px] font-semibold">
        {label}
      </span>
    </button>
  );
}

function ProductCard({
  entry,
  categoryName,
  count,
  onChoose,
}: {
  entry: CatalogEntry;
  categoryName: string | null;
  count: number;
  onChoose: Choose;
}) {
  const t = useTranslations("vente");
  const { product } = entry;
  return (
    <li className="relative min-w-0">
      <button
        type="button"
        aria-label={t("ajouter", { nom: product.nom })}
        onClick={() => onChoose(entry, null)}
        className="press flex w-full flex-col gap-2 rounded-card border border-border bg-card p-2 pb-2.5 text-left shadow-card"
      >
        <span className="relative block">
          <CategoryTile
            categoryId={product.categoryId}
            categoryName={categoryName}
            imageUrl={product.imageUrl ?? null}
            className="aspect-square w-full rounded-field bg-muted text-foreground"
            iconClassName="size-7"
          />
          <span
            aria-hidden
            className="absolute bottom-1 right-1 flex size-7 items-center justify-center rounded-full border border-border bg-card"
          >
            <Plus className="size-4" />
          </span>
        </span>
        <span className="line-clamp-2 h-[34px] break-words px-0.5 text-[13px] font-semibold leading-tight">
          {product.nom}
        </span>
        <span className="whitespace-nowrap px-0.5 text-xs font-bold tabular-nums min-[420px]:text-[13px]">
          {product.prixMin == null
            ? t("prix.aLaVente")
            : t("prix.min", { montant: formatGNF(product.prixMin) })}
        </span>
      </button>
      {count > 0 ? (
        <span
          aria-hidden
          className="pointer-events-none absolute right-1 top-1 flex h-[26px] min-w-[26px] items-center justify-center rounded-full border-2 border-card bg-primary px-1.5 text-[13px] font-bold text-primary-foreground"
        >
          {count}
        </span>
      ) : null}
    </li>
  );
}
