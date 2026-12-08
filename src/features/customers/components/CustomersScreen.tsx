"use client";

import { AddButton } from "@/components/shared/AddButton";
import { Modal } from "@/components/shared/Modal";
import { useToast } from "@/components/shared/Toast";
import { CustomerForm } from "./CustomerForm";
import { useState } from "react";

import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { formatGNF } from "@/lib/format";
import { useCustomers, useCustomersSummary } from "../api/queries";
import { DEFAULT_SORT, toApiQuery } from "../lib/customers-query";
import { CustomerRow } from "./CustomerRow";

const FILTER_PARAMS = {
  q: parseAsString.withDefault(""),
  dette: parseAsString,
  statut: parseAsString,
  tri: parseAsString.withDefault(DEFAULT_SORT),
};

/**
 * Écran Clients (FRN-02) : ce qu'on doit à chacun, avec recherche, filtre
 * « avec dette » et tri par montant dû. Le bouton « + » crée une fiche.
 */
export function CustomersScreen() {
  const t = useTranslations("clients");
  const [state, setState] = useQueryStates(FILTER_PARAMS);
  const [adding, setAdding] = useState(false);
  const toast = useToast();
  const search = useDebouncedValue(state.q, 300);
  const customers = useCustomers(toApiQuery(state, search));
  const summary = useCustomersSummary();

  const pages = customers.data?.pages ?? [];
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
        action={<AddButton label={t("ajouter")} onClick={() => setAdding(true)} />}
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
        status={customers.isPending ? "loading" : customers.isError ? "error" : "ready"}
        getKey={(customer) => customer.id}
        renderItem={(customer) => <CustomerRow customer={customer} />}
        searchValue={state.q}
        onSearchChange={(value) => void setState({ q: value })}
        searchPlaceholder={t("rechercher")}
        filterGroups={filterGroups}
        filterValues={{ dette: state.dette, statut: state.statut }}
        onFiltersChange={(values: FilterValues) =>
          void setState({ dette: values.dette ?? null, statut: values.statut ?? null })
        }
        onClear={() => void setState({ q: "", dette: null, statut: null })}
        hasMore={customers.hasNextPage}
        loadingMore={customers.isFetchingNextPage}
        onLoadMore={() => void customers.fetchNextPage()}
        onRetry={() => void customers.refetch()}
        emptyMessage={t("aucun")}
      />
      <Modal
        open={adding}
        title={t("formulaire.titreNouveau")}
        onClose={() => setAdding(false)}
      >
        <CustomerForm
          onDone={(saved) => {
            setAdding(false);
            toast.show(t("cree", { nom: saved.nom }));
          }}
        />
      </Modal>
    </>
  );
}
