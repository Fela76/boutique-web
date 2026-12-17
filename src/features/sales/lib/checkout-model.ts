import { parsePaymentAmount } from "@/components/shared/PaymentSheet";
import {
  computeSaleTotals,
  SaleTotalsError,
  type PaymentMethod,
  type SaleTotals,
} from "@/lib/domain/sale-totals";
import { cartSubtotal, type CartLine } from "./cart";

/** Une ligne de paiement à l'écran. `texte: null` sur la 1re ligne = « tout le reste ». */
export interface PaymentRow {
  moyen: PaymentMethod;
  texte: string | null;
}

export const MAX_PAYMENTS = 3;

export interface CheckoutState {
  remiseText: string;
  rows: readonly PaymentRow[];
  especesText: string;
}

export interface CheckoutView {
  total: number;
  remise: number;
  /** Montants effectivement envoyés, dans l'ordre des lignes. */
  montants: number[];
  especesDonnees: number | undefined;
  /** `null` : les montants sont incohérents (paiements au-dessus du total…). */
  totals: SaleTotals | null;
}

/** Ce qui découle de la saisie : total après remise, montants, monnaie, reste dû. */
export function viewCheckout(
  lines: readonly CartLine[],
  state: CheckoutState,
  discountAllowed: boolean,
  /** Plafond de la remise en % du sous-total : 100 pour l'admin, le plafond de la boutique pour un vendeur (RG-04). */
  maxPct = 100,
  /** Plafond en GNF, en plus du pourcentage (prix minimum des articles, pour un vendeur). */
  maxAmount = Number.POSITIVE_INFINITY,
): CheckoutView {
  const sousTotal = cartSubtotal(lines);
  const ceiling = Math.min(Math.floor((sousTotal * maxPct) / 100), maxAmount);
  const remise = discountAllowed
    ? Math.min(parsePaymentAmount(state.remiseText) ?? 0, sousTotal, ceiling)
    : 0;
  const total = sousTotal - remise;

  const explicit = state.rows.map((row) =>
    row.texte === null ? null : (parsePaymentAmount(row.texte) ?? 0),
  );
  const others = explicit.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const montants = explicit.map((value, index) =>
    value === null ? (index === 0 ? Math.max(0, total - others) : 0) : value,
  );

  const typed = parsePaymentAmount(state.especesText);
  const especesDonnees = typed === null || typed === 0 ? undefined : typed;

  try {
    const totals = computeSaleTotals({
      lignes: lines.map((l) => ({
        quantite: l.quantiteSaisie,
        prixUnitaire: l.prixUnitaire ?? 0,
      })),
      remise,
      paiements: state.rows.map((row, i) => ({
        moyen: row.moyen,
        montant: montants[i] ?? 0,
      })),
      ...(especesDonnees !== undefined ? { especesDonnees } : {}),
    });
    return { total, remise, montants, especesDonnees, totals };
  } catch (error) {
    if (error instanceof SaleTotalsError) {
      return { total, remise, montants, especesDonnees, totals: null };
    }
    throw error;
  }
}
