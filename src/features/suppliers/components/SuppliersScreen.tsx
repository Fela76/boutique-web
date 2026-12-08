"use client";

import { AddButton } from "@/components/shared/AddButton";
import { Modal } from "@/components/shared/Modal";
import { useToast } from "@/components/shared/Toast";
import { SupplierForm } from "./SupplierForm";
import { useState } from "react";

import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useSuppliers } from "../api/queries";
import { DEFAULT_SORT, toApiQuery } from "../lib/suppliers-query";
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
  const [adding, setAdding] = useState(false);
  const toast = useToast();
  const search = useDebouncedValue(state.q, 300);
  const suppliers = useSuppliers(toApiQuery(state, search));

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
        backHref="/plus"
        action={<AddButton label={t("ajouter")} onClick={() => setAdding(true)} />}
      />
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
        onClear={() => void setState({ q: "", dette: null, statut: null })}
        hasMore={suppliers.hasNextPage}
        loadingMore={suppliers.isFetchingNextPage}
        onLoadMore={() => void suppliers.fetchNextPage()}
        onRetry={() => void suppliers.refetch()}
        emptyMessage={t("aucun")}
      />
      <Modal
        open={adding}
        title={t("formulaire.titreNouveau")}
        onClose={() => setAdding(false)}
      >
        <SupplierForm
          onDone={(saved) => {
            setAdding(false);
            toast.show(t("cree", { nom: saved.nom }));
          }}
        />
      </Modal>
    </>
  );
}
