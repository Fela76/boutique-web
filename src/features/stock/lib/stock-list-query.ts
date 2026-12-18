/**
 * Ce que l'écran Stock garde dans l'URL (recherche, filtres, tri) et ce qu'il en
 * fait pour interroger l'API.
 */
export const SORTS = {
  recent: { sortBy: "createdAt", sortOrder: "desc" },
  "stock-asc": { sortBy: "stock", sortOrder: "asc" },
  "stock-desc": { sortBy: "stock", sortOrder: "desc" },
  "nom-asc": { sortBy: "nom", sortOrder: "asc" },
} as const;

export type SortKey = keyof typeof SORTS;
/** Le dernier produit ajouté en haut : on retrouve tout de suite ce qu'on vient de saisir. */
export const DEFAULT_SORT: SortKey = "recent";

export function isSortKey(value: string): value is SortKey {
  return value in SORTS;
}

/** La recherche ne part qu'à 2 caractères. */
export const MIN_SEARCH_LENGTH = 2;

export interface StockListState {
  q: string;
  categorie: string | null;
  etat: string | null;
  peremption: string | null;
  tri: string;
}

/** Un `type` (et non une `interface`) : il sert de clé de requête, qui veut un index de chaînes. */
export type StockApiQuery = {
  search?: string;
  categoryId?: string;
  etatStock?: string;
  bientotPerime?: boolean;
  sortBy: string;
  sortOrder: string;
};

export function toApiQuery(state: StockListState, search: string): StockApiQuery {
  const text = search.trim();
  const sort = isSortKey(state.tri) ? SORTS[state.tri] : SORTS[DEFAULT_SORT];
  return {
    ...(text.length >= MIN_SEARCH_LENGTH ? { search: text } : {}),
    ...(state.categorie !== null ? { categoryId: state.categorie } : {}),
    ...(state.etat !== null ? { etatStock: state.etat } : {}),
    ...(state.peremption === "bientot" ? { bientotPerime: true } : {}),
    sortBy: sort.sortBy,
    sortOrder: sort.sortOrder,
  };
}
