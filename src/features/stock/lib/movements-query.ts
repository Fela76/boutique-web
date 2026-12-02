import { MOVEMENT_TYPES } from "../api/schemas";

/**
 * Ce que l'écran Mouvements garde dans l'URL (recherche, filtres, tri) et ce
 * qu'il en fait pour interroger l'API.
 */
export const SORTS = {
  recents: "desc",
  anciens: "asc",
} as const;

export type SortKey = keyof typeof SORTS;
export const DEFAULT_SORT: SortKey = "recents";

export function isSortKey(value: string): value is SortKey {
  return value in SORTS;
}

/** Périodes proposées : aujourd'hui, 7 et 30 derniers jours. */
export const PERIODS = { aujourdhui: 0, "7j": 6, "30j": 29 } as const;
export type PeriodKey = keyof typeof PERIODS;

export function isPeriodKey(value: string): value is PeriodKey {
  return value in PERIODS;
}

/** La recherche ne part qu'à 2 caractères. */
export const MIN_SEARCH_LENGTH = 2;

export interface MovementsListState {
  q: string;
  type: string | null;
  utilisateur: string | null;
  periode: string | null;
  produit: string | null;
  tri: string;
}

/** Un `type` (et non une `interface`) : il sert de clé de requête, qui veut un index de chaînes. */
export type MovementsApiQuery = {
  search?: string;
  type?: string;
  userId?: string;
  productId?: string;
  from?: string;
  sortOrder: string;
};

/**
 * Début de la période, à minuit (heure de Conakry, UTC+0) : la valeur ne change
 * qu'une fois par jour, donc la liste n'est pas rechargée en boucle.
 */
export function periodStart(period: PeriodKey, now: Date): string {
  const midnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - PERIODS[period],
  );
  return new Date(midnight).toISOString();
}

export function isMovementType(value: string): boolean {
  return (MOVEMENT_TYPES as readonly string[]).includes(value);
}

export function toApiQuery(
  state: MovementsListState,
  search: string,
  now: Date = new Date(),
): MovementsApiQuery {
  const text = search.trim();
  return {
    ...(text.length >= MIN_SEARCH_LENGTH ? { search: text } : {}),
    ...(state.type !== null && isMovementType(state.type) ? { type: state.type } : {}),
    ...(state.utilisateur !== null ? { userId: state.utilisateur } : {}),
    ...(state.produit !== null ? { productId: state.produit } : {}),
    ...(state.periode !== null && isPeriodKey(state.periode)
      ? { from: periodStart(state.periode, now) }
      : {}),
    sortOrder: isSortKey(state.tri) ? SORTS[state.tri] : SORTS[DEFAULT_SORT],
  };
}
