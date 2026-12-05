/** Ce que l'écran Fournisseurs garde dans l'URL (recherche, filtres, tri) et ce qu'il en fait pour l'API. */
export const SORTS = {
  "nom-asc": { sortBy: "nom", sortOrder: "asc" },
  "dette-desc": { sortBy: "dette", sortOrder: "desc" },
} as const;

export type SortKey = keyof typeof SORTS;
export const DEFAULT_SORT: SortKey = "dette-desc";

export function isSortKey(value: string): value is SortKey {
  return value in SORTS;
}

/** La recherche ne part qu'à 2 caractères. */
export const MIN_SEARCH_LENGTH = 2;

export interface SuppliersListState {
  q: string;
  dette: string | null;
  statut: string | null;
  tri: string;
}

/** Un `type` (et non une `interface`) : il sert de clé de requête, qui veut un index de chaînes. */
export type SuppliersApiQuery = {
  search?: string;
  avecDette?: boolean;
  actif: boolean;
  sortBy: string;
  sortOrder: string;
};

/** Sans choix de statut, la liste montre les fournisseurs actifs ; « Désactivés » montre les autres. */
export function toApiQuery(state: SuppliersListState, search: string): SuppliersApiQuery {
  const text = search.trim();
  const sort = isSortKey(state.tri) ? SORTS[state.tri] : SORTS[DEFAULT_SORT];
  return {
    ...(text.length >= MIN_SEARCH_LENGTH ? { search: text } : {}),
    ...(state.dette === "avec" ? { avecDette: true } : {}),
    actif: state.statut !== "desactives",
    sortBy: sort.sortBy,
    sortOrder: sort.sortOrder,
  };
}
