"use client";

import { FileUp, Plus, Tag } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { Card } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { STOCK_STATES } from "../api/schemas";
import { useCategories, useProducts } from "../api/queries";
import { DEFAULT_SORT, SORTS, toApiQuery } from "../lib/list-query";
import { ProductRow } from "./ProductRow";

const FILTER_PARAMS = {
  q: parseAsString.withDefault(""),
  categorie: parseAsString,
  etat: parseAsString,
  statut: parseAsString,
  tri: parseAsString.withDefault(DEFAULT_SORT),
};

/**
 * Écran Produits (PRD-05) : recherche, filtres et tri gardés dans l'URL,
 * pages de 20 avec « Voir plus ». Le bouton « + » n'existe que pour l'admin.
 */
export function ProductsScreen() {
  const t = useTranslations("produits");
  const { data: user } = useCurrentUser();
  const [state, setState] = useQueryStates(FILTER_PARAMS);
  const search = useDebouncedValue(state.q, 300);
  const products = useProducts(toApiQuery(state, search));
  const categories = useCategories();

  const pages = products.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages.at(-1)?.meta.total ?? 0;

  const filterGroups: FilterGroup[] = [
    {
      id: "categorie",
      label: t("filtre.categorie"),
      options: (categories.data ?? [])
        .filter((category) => category.actif)
        .map((category) => ({ value: category.id, label: category.nom })),
    },
    {
      id: "etat",
      label: t("filtre.etatStock"),
      options: STOCK_STATES.map((value) => ({ value, label: t(`etat.${value}`) })),
    },
    {
      id: "statut",
      label: t("filtre.statut"),
      options: [
        { value: "actifs", label: t("filtre.actifs") },
        { value: "desactives", label: t("filtre.desactives") },
      ],
    },
  ].filter((group) => group.options.length > 0);

  function applyFilters(values: FilterValues): void {
    void setState({
      categorie: values.categorie ?? null,
      etat: values.etat ?? null,
      statut: values.statut ?? null,
    });
  }

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        {...(products.isSuccess ? { subtitle: t("compteur", { count: total }) } : {})}
        action={
          can(user, "products.write") ? (
            <Link
              href="/produits/nouveau"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
            >
              <Plus className="size-5" aria-hidden />
              <span className="sr-only">{t("ajouter")}</span>
            </Link>
          ) : undefined
        }
      />
      {can(user, "products.write") ? (
        <div className="mb-3 grid grid-cols-2 gap-3">
          <Link href="/produits/categories">
            <Card className="flex h-full items-center gap-3 p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
                <Tag className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-bold">{t("categories")}</span>
                <span className="block text-xs text-muted-foreground">{t("gerer")}</span>
              </span>
            </Card>
          </Link>
          <Link href="/produits/importer">
            <Card className="flex h-full items-center gap-3 p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
                <FileUp className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-bold">{t("importer")}</span>
                <span className="block text-xs text-muted-foreground">
                  {t("importerAide")}
                </span>
              </span>
            </Card>
          </Link>
        </div>
      ) : null}
      <FilterableList
        items={items}
        total={total}
        status={products.isPending ? "loading" : products.isError ? "error" : "ready"}
        getKey={(product) => product.id}
        renderItem={(product) => <ProductRow product={product} />}
        searchValue={state.q}
        onSearchChange={(value) => void setState({ q: value })}
        searchPlaceholder={t("rechercher")}
        filterGroups={filterGroups}
        filterValues={{
          categorie: state.categorie,
          etat: state.etat,
          statut: state.statut,
        }}
        onFiltersChange={applyFilters}
        sortValue={state.tri in SORTS ? state.tri : DEFAULT_SORT}
        sortOptions={[
          { value: "nom-asc", label: t("tri.nomAsc") },
          { value: "nom-desc", label: t("tri.nomDesc") },
          { value: "prix-asc", label: t("tri.prixAsc") },
          { value: "prix-desc", label: t("tri.prixDesc") },
          { value: "recents", label: t("tri.recents") },
        ]}
        onSortChange={(value) => void setState({ tri: value })}
        onClear={() =>
          void setState({ q: "", categorie: null, etat: null, statut: null })
        }
        hasMore={products.hasNextPage}
        loadingMore={products.isFetchingNextPage}
        onLoadMore={() => void products.fetchNextPage()}
        onRetry={() => void products.refetch()}
        emptyMessage={t("aucun")}
      />
    </>
  );
}
