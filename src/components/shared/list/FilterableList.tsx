"use client";

import { Search, SearchX, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterSheet } from "./FilterSheet";
import {
  countActiveFilters,
  type FilterGroup,
  type FilterValues,
  type SortOption,
} from "./types";

interface FilterableListProps<T> {
  items: readonly T[];
  /** Nombre total d'éléments qui correspondent, toutes pages confondues. */
  total: number;
  status: "loading" | "error" | "ready";
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  /** Bouton rond dans le champ de recherche (par exemple le scan). */
  searchAction?: ReactNode;
  /** Ordinateur : les lignes sur deux colonnes (design v19). */
  twoColumns?: boolean;
  filterGroups: readonly FilterGroup[];
  filterValues: FilterValues;
  onFiltersChange: (values: FilterValues) => void;
  sortValue: string;
  sortOptions: readonly SortOption[];
  onSortChange: (value: string) => void;
  /** Efface la recherche et les filtres. */
  onClear: () => void;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
  /** Message quand la liste est vide sans recherche ni filtre (« Aucun produit pour le moment »). */
  emptyMessage: string;
}

/**
 * Liste du design, commune à tous les écrans (produits, clients, stock…) :
 * recherche, bouton Filtres avec pastille, « 8 sur 20 », tri, « Voir plus »,
 * et les états chargement, vide et erreur. Elle ne connaît ni l'API ni le
 * métier : l'écran lui donne les éléments et reçoit les choix.
 */
export function FilterableList<T>(props: FilterableListProps<T>) {
  const t = useTranslations("liste");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = countActiveFilters(props.filterValues);
  const isFiltered = activeFilters > 0 || props.searchValue.trim() !== "";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <label className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-[14px] border border-border bg-card px-3">
          <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={props.searchValue}
            onChange={(event) => props.onSearchChange(event.target.value)}
            placeholder={props.searchPlaceholder}
            aria-label={props.searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle"
          />
          {props.searchAction}
        </label>
        {props.filterGroups.length > 0 ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-12 shrink-0 gap-1.5 px-3.5 text-sm"
            onClick={() => setFiltersOpen(true)}
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            {t("filtres")}
            {activeFilters > 0 ? (
              <span
                aria-label={t("filtresActifs", { count: activeFilters })}
                className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground"
              >
                {activeFilters}
              </span>
            ) : null}
          </Button>
        ) : null}
      </div>

      <div className="flex items-center gap-3 px-0.5 text-sm text-muted-foreground">
        {props.status === "ready" ? (
          <span className="tabular-nums">
            {t("info", { shown: props.items.length, total: props.total })}
          </span>
        ) : null}
        {isFiltered ? (
          <button
            type="button"
            onClick={props.onClear}
            className="min-h-11 font-semibold text-foreground"
          >
            {t("effacer")}
          </button>
        ) : null}
        <span className="flex-1" />
        <label className="flex items-center gap-2">
          <span className="sr-only">{t("trier")}</span>
          <select
            value={props.sortValue}
            onChange={(event) => props.onSortChange(event.target.value)}
            className="min-h-11 max-w-44 rounded-xl border border-border bg-card px-3 text-[13px] text-foreground"
          >
            {props.sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {props.status === "loading" ? <Skeleton /> : null}
      {props.status === "error" ? (
        <Card className="flex flex-col items-center gap-3 py-6 text-center">
          <p role="alert" className="font-semibold text-destructive">
            {t("erreur")}
          </p>
          <Button type="button" variant="outline" onClick={props.onRetry}>
            {t("reessayer")}
          </Button>
        </Card>
      ) : null}
      {props.status === "ready" && props.items.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="flex size-12 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <SearchX className="size-6" aria-hidden />
          </span>
          <p className="font-semibold">
            {isFiltered ? t("aucunResultat") : props.emptyMessage}
          </p>
          {isFiltered ? (
            <Button type="button" variant="outline" onClick={props.onClear}>
              {t("effacerFiltres")}
            </Button>
          ) : null}
        </Card>
      ) : null}
      {props.status === "ready" && props.items.length > 0 ? (
        <ul
          className={`divide-y divide-border rounded-card border border-border bg-card px-3 shadow-card ${props.twoColumns === true ? "lg:grid lg:grid-cols-2 lg:gap-x-6" : ""}`}
        >
          {props.items.map((item) => (
            <li key={props.getKey(item)}>{props.renderItem(item)}</li>
          ))}
        </ul>
      ) : null}
      {props.hasMore ? (
        <Button
          type="button"
          variant="outline"
          disabled={props.loadingMore}
          onClick={props.onLoadMore}
        >
          {props.loadingMore
            ? t("chargement")
            : t("voirPlus", { shown: props.items.length, total: props.total })}
        </Button>
      ) : null}

      <FilterSheet
        open={filtersOpen}
        groups={props.filterGroups}
        values={props.filterValues}
        onApply={(values) => {
          props.onFiltersChange(values);
          setFiltersOpen(false);
        }}
        onClose={() => setFiltersOpen(false)}
      />
    </div>
  );
}

function Skeleton() {
  const t = useTranslations("liste");
  return (
    <div role="status" aria-label={t("chargement")} className="flex flex-col gap-2">
      {[0, 1, 2].map((row) => (
        <div key={row} className="h-16 animate-pulse rounded-card bg-muted" />
      ))}
    </div>
  );
}
