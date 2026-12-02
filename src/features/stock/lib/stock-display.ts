import { splitIntoPackagings } from "@/lib/domain/packaging";
import { formatQuantity } from "@/lib/format";
import type { StockState } from "../api/schemas";
import { pluralizeUnit } from "./movement-display";

/** Couleur du badge d'état, la même que sur la liste des produits. */
export const STATE_TONES = {
  NORMAL: "success",
  FAIBLE: "warning",
  EPUISE: "danger",
  NEGATIF: "danger",
} as const satisfies Record<StockState, string>;

/**
 * Le stock exprimé avec le plus grand conditionnement qui y tient :
 * 34 pièces avec un carton de 12 → « 2 cartons + 10 pièces ». `null` quand il n'y
 * a rien à convertir (pas de conditionnement, ou stock trop petit pour en remplir un).
 */
export function describeInPackagings(
  stock: number,
  unitName: string,
  packagings: readonly { nom: string; quantiteBase: number }[],
): string | null {
  const fitting = packagings
    .filter((packaging) => packaging.quantiteBase > 1 && packaging.quantiteBase <= stock)
    .sort((a, b) => b.quantiteBase - a.quantiteBase)[0];
  if (fitting === undefined) return null;
  const { conditionnements, reste } = splitIntoPackagings(stock, fitting.quantiteBase);
  const head = `${conditionnements} ${pluralizeUnit(fitting.nom, conditionnements)}`;
  return reste > 0
    ? `${head} + ${formatQuantity(reste)} ${pluralizeUnit(unitName, reste)}`
    : head;
}
