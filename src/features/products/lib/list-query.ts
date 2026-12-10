/**
 * Ce que l'écran Produits garde dans l'URL (recherche, filtres, tri) et ce
 * qu'il en fait pour interroger l'API.
 */
export const SORTS = {
  "nom-asc": { sortBy: "nom", sortOrder: "asc" },
  "nom-desc": { sortBy: "nom", sortOrder: "desc" },
  "prix-asc": { sortBy: "prixVente", sortOrder: "asc" },
  "prix-desc": { sortBy: "prixVente", sortOrder: "desc" },
  recents: { sortBy: "createdAt", sortOrder: "desc" },
} as const;

export type SortKey = keyof typeof SORTS;
export const DEFAULT_SORT: SortKey = "recents";

export function isSortKey(value: string): value is SortKey {
  return value in SORTS;
}

/** La recherche ne part qu'à 2 caractères (PRD-05). */
export const MIN_SEARCH_LENGTH = 2;

export interface ListState {
  q: string;
  categorie: string | null;
  etat: string | null;
  statut: string | null;
  tri: string;
}

/** Un `type` (et non une `interface`) : il sert de clé de requête, qui veut un index de chaînes. */
export type ProductsApiQuery = {
  search?: string;
  categoryId?: string;
  etatStock?: string;
  actif: boolean;
  sortBy: string;
  sortOrder: string;
};

/** Sans choix de statut, la liste montre les produits actifs ; « Désactivés » montre les autres. */
export function toApiQuery(state: ListState, search: string): ProductsApiQuery {
  const text = search.trim();
  const sort = isSortKey(state.tri) ? SORTS[state.tri] : SORTS[DEFAULT_SORT];
  return {
    ...(text.length >= MIN_SEARCH_LENGTH ? { search: text } : {}),
    ...(state.categorie !== null ? { categoryId: state.categorie } : {}),
    ...(state.etat !== null ? { etatStock: state.etat } : {}),
    actif: state.statut !== "desactives",
    sortBy: sort.sortBy,
    sortOrder: sort.sortOrder,
  };
}
