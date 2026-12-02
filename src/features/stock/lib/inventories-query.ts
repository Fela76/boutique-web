import { INVENTORY_STATUSES } from "../api/inventory-schemas";

/** Ce que l'écran Inventaires garde dans l'URL (recherche, filtre, tri) et ce qu'il en fait pour l'API. */
export const SORTS = {
  recents: "desc",
  anciens: "asc",
} as const;

export type SortKey = keyof typeof SORTS;
export const DEFAULT_SORT: SortKey = "recents";

export function isSortKey(value: string): value is SortKey {
  return value in SORTS;
}

/** La recherche ne part qu'à 2 caractères. */
export const MIN_SEARCH_LENGTH = 2;

export interface InventoriesListState {
  q: string;
  statut: string | null;
  tri: string;
}

/** Un `type` (et non une `interface`) : il sert de clé de requête, qui veut un index de chaînes. */
export type InventoriesApiQuery = {
  search?: string;
  statut?: string;
  sortOrder: string;
};

export function toApiQuery(
  state: InventoriesListState,
  search: string,
): InventoriesApiQuery {
  const text = search.trim();
  return {
    ...(text.length >= MIN_SEARCH_LENGTH ? { search: text } : {}),
    ...(state.statut !== null &&
    (INVENTORY_STATUSES as readonly string[]).includes(state.statut)
      ? { statut: state.statut }
      : {}),
    sortOrder: isSortKey(state.tri) ? SORTS[state.tri] : SORTS[DEFAULT_SORT],
  };
}
