"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { formatGNF } from "@/lib/format";
import { useSuppliers, useSuppliersSummary } from "../api/queries";
import { DEFAULT_SORT, SORTS, toApiQuery } from "../lib/suppliers-query";
import { SupplierRow } from "./SupplierRow";

const FILTER_PARAMS = {
  q: parseAsString.withDefault(""),
  dette: parseAsString,
  statut: parseAsString,
  tri: parseAsString.withDefault(DEFAULT_SORT),
};

/**
 * Écran Fournisseurs (FRN-02) : ce qu'on doit à chacun, avec recherche, filtre
 * « avec dette » et tri par montant dû. Le bouton « + » crée une fiche.
 */
export function SuppliersScreen() {
  const t = useTranslations("fournisseurs");
  const [state, setState] = useQueryStates(FILTER_PARAMS);
  const search = useDebouncedValue(state.q, 300);
  const suppliers = useSuppliers(toApiQuery(state, search));
  const summary = useSuppliersSummary();

  const pages = suppliers.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages.at(-1)?.meta.total ?? 0;

  const filterGroups: FilterGroup[] = [
    {
      id: "dette",
      label: t("filtre.dette"),
      options: [{ value: "avec", label: t("filtre.avecDette") }],
    },
    {
      id: "statut",
      label: t("filtre.statut"),
      options: [
        { value: "actifs", label: t("filtre.actifs") },
        { value: "desactives", label: t("filtre.desactives") },
      ],
    },
  ];

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        subtitle={t("sousTitre")}
        action={
          <Link
            href="/fournisseurs/nouveau"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Plus className="size-5" aria-hidden />
            <span className="sr-only">{t("ajouter")}</span>
          </Link>
        }
      />
      {summary.data !== undefined ? (
        <SummaryCard
          className="mb-4"
          label={t("totalDu")}
          value={formatGNF(summary.data.totalDette)}
          hint={t("aPayer", { count: summary.data.avecDette })}
        />
      ) : null}
      <FilterableList
        items={items}
        total={total}
        status={suppliers.isPending ? "loading" : suppliers.isError ? "error" : "ready"}
        getKey={(supplier) => supplier.id}
        renderItem={(supplier) => <SupplierRow supplier={supplier} />}
        searchValue={state.q}
        onSearchChange={(value) => void setState({ q: value })}
        searchPlaceholder={t("rechercher")}
        filterGroups={filterGroups}
        filterValues={{ dette: state.dette, statut: state.statut }}
        onFiltersChange={(values: FilterValues) =>
          void setState({ dette: values.dette ?? null, statut: values.statut ?? null })
        }
        sortValue={state.tri in SORTS ? state.tri : DEFAULT_SORT}
        sortOptions={[
          { value: "nom-asc", label: t("tri.nom") },
          { value: "dette-desc", label: t("tri.dette") },
        ]}
        onSortChange={(value) => void setState({ tri: value })}
        onClear={() => void setState({ q: "", dette: null, statut: null })}
        hasMore={suppliers.hasNextPage}
        loadingMore={suppliers.isFetchingNextPage}
        onLoadMore={() => void suppliers.fetchNextPage()}
        onRetry={() => void suppliers.refetch()}
        emptyMessage={t("aucun")}
      />
    </>
  );
}
