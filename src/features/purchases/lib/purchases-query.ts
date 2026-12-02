import { PAYMENT_STATUSES, RECEPTION_STATUSES } from "../api/schemas";

/** Ce que l'écran Achats garde dans l'URL (recherche, filtres) et ce qu'il en fait pour l'API. */
export interface PurchasesListState {
  q: string;
  paiement: string | null;
  reception: string | null;
  periode: string | null;
  fournisseur: string | null;
}

/** Un `type` (et non une `interface`) : il sert de clé de requête, qui veut un index de chaînes. */
export type PurchasesApiQuery = {
  search?: string;
  statutPaiement?: string;
  statutReception?: string;
  supplierId?: string;
  from?: string;
};

/** La recherche ne part qu'à 2 caractères. */
export const MIN_SEARCH_LENGTH = 2;

export const PERIODS = { "7j": 6, "30j": 29 } as const;
export type PeriodKey = keyof typeof PERIODS;

export function isPeriodKey(value: string): value is PeriodKey {
  return value in PERIODS;
}

/**
 * Début de la période, à minuit (UTC+0, heure de Conakry) : la valeur ne change
 * qu'une fois par jour, donc la liste n'est pas rechargée en boucle.
 */
export function periodStart(period: PeriodKey, now: Date): string {
  const midnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - PERIODS[period],
  );
  return new Date(midnight).toISOString().slice(0, 10);
}

const oneOf = (list: readonly string[], value: string | null): value is string =>
  value !== null && list.includes(value);

export function toApiQuery(
  state: PurchasesListState,
  search: string,
  now: Date = new Date(),
): PurchasesApiQuery {
  const text = search.trim();
  return {
    ...(text.length >= MIN_SEARCH_LENGTH ? { search: text } : {}),
    ...(oneOf(PAYMENT_STATUSES, state.paiement)
      ? { statutPaiement: state.paiement }
      : {}),
    ...(oneOf(RECEPTION_STATUSES, state.reception)
      ? { statutReception: state.reception }
      : {}),
    ...(state.fournisseur !== null ? { supplierId: state.fournisseur } : {}),
    ...(state.periode !== null && isPeriodKey(state.periode)
      ? { from: periodStart(state.periode, now) }
      : {}),
  };
}
