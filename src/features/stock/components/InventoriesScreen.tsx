"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { isApiError } from "@/lib/api/errors";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useCreateInventory, useInventories } from "../api/inventory-queries";
import { INVENTORY_STATUSES } from "../api/inventory-schemas";
import { DEFAULT_SORT, SORTS, toApiQuery } from "../lib/inventories-query";
import { InventoryRow } from "./InventoryRow";

const FILTER_PARAMS = {
  q: parseAsString.withDefault(""),
  statut: parseAsString,
  tri: parseAsString.withDefault(DEFAULT_SORT),
};

/**
 * Écran Inventaires (STK-06) : l'historique des sessions. Le bouton « + » ouvre une
 * nouvelle session, ou la session déjà en cours : il n'y en a qu'une à la fois.
 */
export function InventoriesScreen() {
  const t = useTranslations("stock.inventaires");
  const router = useRouter();
  const [state, setState] = useQueryStates(FILTER_PARAMS);
  const search = useDebouncedValue(state.q, 300);
  const inventories = useInventories(toApiQuery(state, search));
  const create = useCreateInventory();
  const [error, setError] = useState<string | null>(null);

  const pages = inventories.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages.at(-1)?.meta.total ?? 0;

  function startInventory(): void {
    setError(null);
    create.mutate(undefined, {
      onSuccess: (inventory) => router.push(`/stock/inventaires/${inventory.id}`),
      onError: (failure) => {
        const open =
          isApiError(failure) && failure.code === "INVENTORY_ALREADY_OPEN"
            ? failure.details?.inventoryId
            : undefined;
        if (typeof open === "string") {
          router.push(`/stock/inventaires/${open}`);
        } else {
          setError(t("erreurCreation"));
        }
      },
    });
  }

  const filterGroups: FilterGroup[] = [
    {
      id: "statut",
      label: t("filtre.statut"),
      options: INVENTORY_STATUSES.map((value) => ({
        value,
        label: t(`statut.${value}`),
      })),
    },
  ];

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        subtitle={t("sousTitre")}
        backHref="/stock"
        action={
          <button
            type="button"
            disabled={create.isPending}
            onClick={startInventory}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
          >
            <Plus className="size-5" aria-hidden />
            <span className="sr-only">{t("nouveau")}</span>
          </button>
        }
      />
      {error !== null ? (
        <p role="alert" className="mb-3 text-destructive">
          {error}
        </p>
      ) : null}
      <FilterableList
        items={items}
        total={total}
        status={
          inventories.isPending ? "loading" : inventories.isError ? "error" : "ready"
        }
        getKey={(inventory) => inventory.id}
        renderItem={(inventory) => <InventoryRow inventory={inventory} />}
        searchValue={state.q}
        onSearchChange={(value) => void setState({ q: value })}
        searchPlaceholder={t("rechercher")}
        filterGroups={filterGroups}
        filterValues={{ statut: state.statut }}
        onFiltersChange={(values: FilterValues) =>
          void setState({ statut: values.statut ?? null })
        }
        sortValue={state.tri in SORTS ? state.tri : DEFAULT_SORT}
        sortOptions={[
          { value: "recents", label: t("tri.recents") },
          { value: "anciens", label: t("tri.anciens") },
        ]}
        onSortChange={(value) => void setState({ tri: value })}
        onClear={() => void setState({ q: "", statut: null })}
        hasMore={inventories.hasNextPage}
        loadingMore={inventories.isFetchingNextPage}
        onLoadMore={() => void inventories.fetchNextPage()}
        onRetry={() => void inventories.refetch()}
        emptyMessage={t("aucun")}
      />
    </>
  );
}
