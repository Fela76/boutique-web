import { parseQuantityInput } from "@/lib/domain/quantity-input";
import { planLine, PurchaseRuleError } from "@/lib/domain/purchase-plan";
import type {
  PackagingChoice,
  PurchasableProduct,
  PurchasePayload,
} from "../api/schemas";

/** Une ligne en cours de saisie : tout est du texte, c'est ce que tape l'utilisateur. */
export interface LineDraft {
  key: string;
  product: PurchasableProduct;
  packagings: readonly PackagingChoice[];
  /** `null` : l'unité de base. */
  packagingId: string | null;
  nb: string;
  cout: string;
}

let nextKey = 0;
export function newLine(
  product: PurchasableProduct,
  packagings: readonly PackagingChoice[],
  partial: Partial<LineDraft> = {},
): LineDraft {
  nextKey += 1;
  return {
    key: `line-${nextKey}`,
    product,
    packagings,
    packagingId: null,
    nb: "",
    cout: "",
    ...partial,
  };
}

/** Combien d'unités de base dans le conditionnement choisi (1 pour l'unité de base). */
export function perPackaging(line: LineDraft): number {
  return line.packagings.find((p) => p.id === line.packagingId)?.quantiteBase ?? 1;
}

/** Prix d'un conditionnement proposé au départ : le coût de l'unité de base × son contenu. */
export function suggestedCost(
  product: PurchasableProduct,
  quantiteBase: number,
): number | null {
  const unit =
    product.coutRevient !== undefined && product.coutRevient > 0
      ? product.coutRevient
      : product.prixAchat;
  return unit === undefined || unit <= 0 ? null : unit * quantiteBase;
}

/** Un montant saisi : « 252 000 » ou « 252000 ». */
export function parseAmountInput(text: string): number | null {
  const cleaned = text.replace(/\s/g, "");
  return /^\d+$/.test(cleaned) ? Number(cleaned) : null;
}

export interface LineSummary {
  quantite: number;
  coutTotal: number;
  coutUnitaire: number;
}

/** Ce que la ligne donne en unités de base et en GNF ; `null` tant que la saisie est incomplète. */
export function summarizeLine(line: LineDraft): LineSummary | null {
  const nb = parseQuantityInput(line.nb);
  const cout = parseAmountInput(line.cout);
  if (nb === null || nb <= 0 || cout === null) return null;
  try {
    return planLine(nb, cout, perPackaging(line));
  } catch (error) {
    if (error instanceof PurchaseRuleError) return null;
    throw error;
  }
}

export function totalOf(lines: readonly LineDraft[]): number {
  return lines.reduce((sum, line) => sum + (summarizeLine(line)?.coutTotal ?? 0), 0);
}

/** Le code de l'erreur est aussi la clé du texte : `achats.formulaire.erreurs.<code>`. */
export type LineError = "quantite" | "entier" | "cout";

/** Un conditionnement se compte en entiers ; l'unité de base, selon que l'unité se divise. */
export function validateLine(line: LineDraft): LineError | null {
  const nb = parseQuantityInput(line.nb);
  if (nb === null || nb <= 0) return "quantite";
  const mustBeWhole = line.packagingId !== null || !line.product.unite.decimale;
  if (mustBeWhole && !Number.isInteger(nb)) return "entier";
  if (parseAmountInput(line.cout) === null) return "cout";
  return null;
}

export interface FormValues {
  date: string;
  supplierId: string | null;
  fournisseurLibre: string;
  notes: string;
  /** Texte saisi ; vide : rien n'est payé maintenant. */
  paye: string;
  moyen: "ESPECES" | "ORANGE_MONEY" | "MTN_MOMO";
}

/** Corps de `POST /purchases` à partir de la saisie ; les lignes doivent déjà être valides. */
export function toPayload(
  values: FormValues,
  lines: readonly LineDraft[],
): PurchasePayload {
  const paid = parseAmountInput(values.paye);
  const libre = values.fournisseurLibre.trim();
  const notes = values.notes.trim();
  return {
    ...(values.date !== "" ? { date: values.date } : {}),
    ...(values.supplierId !== null
      ? { supplierId: values.supplierId }
      : libre !== ""
        ? { fournisseurLibre: libre }
        : {}),
    ...(notes !== "" ? { notes } : {}),
    lignes: lines.map((line) => ({
      productId: line.product.id,
      packagingId: line.packagingId,
      nbConditionnements: parseQuantityInput(line.nb) ?? 0,
      coutConditionnement: parseAmountInput(line.cout) ?? 0,
    })),
    ...(paid !== null && paid > 0
      ? { paiement: { montant: paid, moyen: values.moyen } }
      : {}),
  };
}

/**
 * Sans fiche fournisseur et pas entièrement payé : le reste dû ne pourra pas être suivi.
 * Un simple avertissement, jamais un blocage (RG-23).
 */
export function untrackableDebt(
  supplierId: string | null,
  total: number,
  paid: number,
): boolean {
  return supplierId === null && total > 0 && paid < total;
}
