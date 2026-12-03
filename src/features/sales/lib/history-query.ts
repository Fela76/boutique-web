import { dayRange } from "./day-range";
import type { SalesApiQuery } from "../api/schemas";

export const PERIODS = ["jour", "7j", "mois", "annee", "perso"] as const;
export type Period = (typeof PERIODS)[number];
export const DEFAULT_PERIOD: Period = "jour";

export function isPeriod(value: string): value is Period {
  return (PERIODS as readonly string[]).includes(value);
}

const DAY_MS = 86_400_000;

/** Le début et la fin de la période, en jours entiers (heure de Conakry = heure universelle). */
export function periodRange(
  period: Period,
  now: Date,
  custom: { du: string | null; au: string | null },
): { from: string; to: string } {
  const today = dayRange(now);
  switch (period) {
    case "jour":
      return today;
    case "7j":
      return { from: dayRange(new Date(now.getTime() - 6 * DAY_MS)).from, to: today.to };
    case "mois": {
      const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));
      return { from: dayRange(first).from, to: dayRange(last).to };
    }
    case "annee":
      return {
        from: `${now.getUTCFullYear()}-01-01T00:00:00.000Z`,
        to: `${now.getUTCFullYear()}-12-31T23:59:59.999Z`,
      };
    case "perso": {
      const start = custom.du ?? today.from.slice(0, 10);
      const end = custom.au ?? start;
      return { from: `${start}T00:00:00.000Z`, to: `${end}T23:59:59.999Z` };
    }
  }
}

export const SORTS = {
  "date-desc": { sortBy: "date", sortOrder: "desc" },
  "date-asc": { sortBy: "date", sortOrder: "asc" },
  "total-desc": { sortBy: "total", sortOrder: "desc" },
  "total-asc": { sortBy: "total", sortOrder: "asc" },
} as const;
export type SortKey = keyof typeof SORTS;
export const DEFAULT_SORT: SortKey = "date-desc";

export function isSortKey(value: string): value is SortKey {
  return value in SORTS;
}

/** Les tranches de montant proposées dans les filtres (GNF). */
export const AMOUNTS = {
  petit: { maxTotal: 9_999 },
  moyen: { minTotal: 10_000, maxTotal: 50_000 },
  grand: { minTotal: 50_001 },
} as const;
export type AmountKey = keyof typeof AMOUNTS;

export function isAmountKey(value: string): value is AmountKey {
  return value in AMOUNTS;
}

export interface HistoryState {
  q: string;
  periode: string;
  du: string | null;
  au: string | null;
  statut: string | null;
  moyen: string | null;
  type: string | null;
  vendeur: string | null;
  montant: string | null;
  tri: string;
}

/** Un `type` (et non une `interface`) : il sert de clé de requête, qui veut un index de chaînes. */
export type HistoryApiQuery = SalesApiQuery & {
  moyen?: string;
  type?: string;
  vendeurId?: string;
  minTotal?: number;
  maxTotal?: number;
  sortBy: string;
  sortOrder: string;
};

/** La recherche ne part qu'à 2 caractères. */
export const MIN_SEARCH_LENGTH = 2;

export function toApiQuery(
  state: HistoryState,
  search: string,
  now: Date,
): HistoryApiQuery {
  const period = isPeriod(state.periode) ? state.periode : DEFAULT_PERIOD;
  const sort = isSortKey(state.tri) ? SORTS[state.tri] : SORTS[DEFAULT_SORT];
  const amount =
    state.montant !== null && isAmountKey(state.montant) ? AMOUNTS[state.montant] : {};
  const text = search.trim();
  return {
    ...periodRange(period, now, { du: state.du, au: state.au }),
    ...(text.length >= MIN_SEARCH_LENGTH ? { search: text } : {}),
    ...(state.statut !== null ? { statut: state.statut } : {}),
    ...(state.moyen !== null ? { moyen: state.moyen } : {}),
    ...(state.type !== null ? { type: state.type } : {}),
    ...(state.vendeur !== null ? { vendeurId: state.vendeur } : {}),
    ...amount,
    sortBy: sort.sortBy,
    sortOrder: sort.sortOrder,
  };
}
