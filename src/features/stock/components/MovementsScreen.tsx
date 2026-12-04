"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useMovements, useMovementUsers } from "../api/queries";
import { MOVEMENT_TYPES } from "../api/schemas";
import {
  DEFAULT_SORT,
  PERIODS,
  SORTS,
  toApiQuery,
  type PeriodKey,
} from "../lib/movements-query";
import { MovementRow } from "./MovementRow";

const FILTER_PARAMS = {
  q: parseAsString.withDefault(""),
  type: parseAsString,
  utilisateur: parseAsString,
  periode: parseAsString,
  produit: parseAsString,
  tri: parseAsString.withDefault(DEFAULT_SORT),
};

/**
 * Écran Mouvements (STK-03) : tous les mouvements de stock, du plus récent au
 * plus ancien. Recherche (nom du produit), filtres type, utilisateur, période,
 * et produit quand on arrive depuis une fiche (`?produit=`).
 */
export function MovementsScreen() {
  const t = useTranslations("stock.mouvements");
  const { data: user } = useCurrentUser();
  const [state, setState] = useQueryStates(FILTER_PARAMS);
  const search = useDebouncedValue(state.q, 300);
  const movements = useMovements(toApiQuery(state, search));
  const users = useMovementUsers();

  const pages = movements.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages.at(-1)?.meta.total ?? 0;
  const productName = state.produit === null ? null : (items[0]?.produit.nom ?? null);

  const filterGroups: FilterGroup[] = [
    {
      id: "type",
      label: t("filtre.type"),
      options: MOVEMENT_TYPES.map((value) => ({ value, label: t(`type.${value}`) })),
    },
    {
      id: "utilisateur",
      label: t("filtre.utilisateur"),
      options: (users.data ?? []).map((user) => ({ value: user.id, label: user.nom })),
    },
    {
      id: "periode",
      label: t("filtre.periode"),
      options: (Object.keys(PERIODS) as PeriodKey[]).map((value) => ({
        value,
        label: t(`periode.${value}`),
      })),
    },
  ].filter((group) => group.options.length > 0);

  function applyFilters(values: FilterValues): void {
    void setState({
      type: values.type ?? null,
      utilisateur: values.utilisateur ?? null,
      periode: values.periode ?? null,
    });
  }

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        backHref="/stock"
        {...(movements.isSuccess ? { subtitle: t("compteur", { count: total }) } : {})}
        action={
          can(user, "stock.adjust") ? (
            <Link
              href="/stock/sortie"
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              <Plus className="size-4" aria-hidden />
              {t("nouvelleSortie")}
            </Link>
          ) : undefined
        }
      />
      {state.produit !== null ? (
        <p className="mb-3 flex items-center gap-2 rounded-[18px] bg-muted p-3 text-sm">
          <span className="min-w-0 flex-1 truncate">
            {t("duProduit", { nom: productName ?? t("ceProduit") })}
          </span>
          <button
            type="button"
            onClick={() => void setState({ produit: null })}
            className="min-h-11 shrink-0 font-semibold"
          >
            {t("tousLesProduits")}
          </button>
        </p>
      ) : null}
      <FilterableList
        items={items}
        total={total}
        status={movements.isPending ? "loading" : movements.isError ? "error" : "ready"}
        getKey={(movement) => movement.id}
        renderItem={(movement) => <MovementRow movement={movement} />}
        searchValue={state.q}
        onSearchChange={(value) => void setState({ q: value })}
        searchPlaceholder={t("rechercher")}
        filterGroups={filterGroups}
        filterValues={{
          type: state.type,
          utilisateur: state.utilisateur,
          periode: state.periode,
        }}
        onFiltersChange={applyFilters}
        sortValue={state.tri in SORTS ? state.tri : DEFAULT_SORT}
        sortOptions={[
          { value: "recents", label: t("tri.recents") },
          { value: "anciens", label: t("tri.anciens") },
        ]}
        onSortChange={(value) => void setState({ tri: value })}
        onClear={() =>
          void setState({
            q: "",
            type: null,
            utilisateur: null,
            periode: null,
            produit: null,
          })
        }
        hasMore={movements.hasNextPage}
        loadingMore={movements.isFetchingNextPage}
        onLoadMore={() => void movements.fetchNextPage()}
        onRetry={() => void movements.refetch()}
        emptyMessage={t("aucun")}
      />
    </>
  );
}
