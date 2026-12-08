"use client";

import { ClipboardCheck, ClipboardList, PackageMinus, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { ShortcutTile } from "@/components/shared/ShortcutTile";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { formatGNF } from "@/lib/format";
import { useStockList, useStockSummary } from "../api/queries";
import { STOCK_STATES } from "../api/schemas";
import { DEFAULT_SORT, SORTS, toApiQuery } from "../lib/stock-list-query";
import { CategoryBars } from "./CategoryBars";
import { StockRow } from "./StockRow";

const FILTER_PARAMS = {
  q: parseAsString.withDefault(""),
  categorie: parseAsString,
  etat: parseAsString,
  peremption: parseAsString,
  tri: parseAsString.withDefault(DEFAULT_SORT),
};

/**
 * Écran Stock (STK-01, STK-09) : valeur au coût de revient, par catégorie,
 * raccourcis (À commander, Inventaire, Mouvements, Sortie), puis la liste des
 * produits avec recherche, filtres et tri gardés dans l'URL.
 */
export function StockScreen() {
  const t = useTranslations("stock.ecran");
  const [state, setState] = useQueryStates(FILTER_PARAMS);
  const search = useDebouncedValue(state.q, 300);
  const summary = useStockSummary();
  const stock = useStockList(toApiQuery(state, search));

  const pages = stock.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages.at(-1)?.meta.total ?? 0;
  const figures = summary.data;

  const filterGroups: FilterGroup[] = [
    {
      id: "categorie",
      label: t("filtre.categorie"),
      options: (figures?.parCategorie ?? [])
        .filter((category) => category.categoryId !== null)
        .map((category) => ({ value: category.categoryId ?? "", label: category.nom })),
    },
    {
      id: "etat",
      label: t("filtre.etat"),
      options: STOCK_STATES.map((value) => ({ value, label: t(`etat.${value}`) })),
    },
    {
      id: "peremption",
      label: t("filtre.peremption"),
      options: [{ value: "bientot", label: t("bientotPerime") }],
    },
  ].filter((group) => group.options.length > 0);

  function applyFilters(values: FilterValues): void {
    void setState({
      categorie: values.categorie ?? null,
      etat: values.etat ?? null,
      peremption: values.peremption ?? null,
    });
  }

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        {...(figures !== undefined
          ? {
              subtitle: t("sousTitre", {
                aCommander: figures.aCommander,
                perimes: figures.bientotPerimes,
              }),
            }
          : {})}
      />
      <div className="mb-4 flex flex-col gap-4">
        {figures !== undefined ? (
          <>
            <SummaryCard
              label={t("valeur")}
              value={formatGNF(figures.valeurTotale)}
              hint={t("produitsActifs", { count: figures.produits })}
            />
            <CategoryBars categories={figures.parCategorie} />
          </>
        ) : null}
        {summary.isError ? (
          <p role="alert" className="text-destructive">
            {t("erreurResume")}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <ShortcutTile
            href="/stock/a-commander"
            icon={ShoppingBag}
            label={t("tuiles.aCommander")}
            {...(figures === undefined
              ? {}
              : {
                  count: figures.aCommander,
                  countLabel: t("tuiles.produits", { count: figures.aCommander }),
                })}
          />
          <ShortcutTile
            href="/stock/inventaires"
            icon={ClipboardCheck}
            label={t("tuiles.inventaire")}
          />
          <ShortcutTile
            href="/stock/mouvements"
            icon={ClipboardList}
            label={t("tuiles.mouvements")}
          />
          <ShortcutTile
            href="/stock/sortie"
            icon={PackageMinus}
            label={t("tuiles.sortie")}
          />
        </div>
      </div>
      <FilterableList
        items={items}
        total={total}
        status={stock.isPending ? "loading" : stock.isError ? "error" : "ready"}
        getKey={(item) => item.productId}
        renderItem={(item) => <StockRow item={item} />}
        searchValue={state.q}
        onSearchChange={(value) => void setState({ q: value })}
        searchPlaceholder={t("rechercher")}
        filterGroups={filterGroups}
        filterValues={{
          categorie: state.categorie,
          etat: state.etat,
          peremption: state.peremption,
        }}
        onFiltersChange={applyFilters}
        sortValue={state.tri in SORTS ? state.tri : DEFAULT_SORT}
        sortOptions={[
          { value: "stock-asc", label: t("tri.stockAsc") },
          { value: "stock-desc", label: t("tri.stockDesc") },
          { value: "nom-asc", label: t("tri.nomAsc") },
        ]}
        onSortChange={(value) => void setState({ tri: value })}
        onClear={() =>
          void setState({ q: "", categorie: null, etat: null, peremption: null })
        }
        hasMore={stock.hasNextPage}
        loadingMore={stock.isFetchingNextPage}
        onLoadMore={() => void stock.fetchNextPage()}
        onRetry={() => void stock.refetch()}
        emptyMessage={t("aucun")}
      />
    </>
  );
}
