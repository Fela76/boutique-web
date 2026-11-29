import { splitIntoPackagings } from "@/lib/domain/packaging";
import { formatQuantity } from "@/lib/format";
import type { Packaging } from "../api/schemas";

/** Unités qui s'écrivent en abrégé : on n'y ajoute jamais de « s » (2 kg, 0,5 l). */
const ABBREVIATIONS = /^(kg|g|mg|l|dl|cl|ml|m|cm|mm)$/i;

/** « carton » → « cartons » ; un nom qui finit déjà par s, x ou z, ou une abréviation, ne change pas. */
export function pluralize(word: string, count: number): string {
  const lower = word.toLowerCase();
  if (ABBREVIATIONS.test(lower)) return lower;
  return count > 1 && !/[sxz]$/.test(lower) ? `${lower}s` : lower;
}

/**
 * Le stock exprimé avec le plus grand conditionnement qui y tient :
 * 34 pièces avec un carton de 12 → « 2 cartons + 10 pièces ».
 * `null` s'il n'y a rien à convertir (pas de conditionnement, ou stock trop
 * petit pour en remplir un).
 */
export function describeStockInPackagings(
  stock: number,
  unitName: string,
  packagings: readonly Packaging[],
): string | null {
  const fitting = packagings
    .filter((packaging) => packaging.quantiteBase > 1 && packaging.quantiteBase <= stock)
    .sort((a, b) => b.quantiteBase - a.quantiteBase)[0];
  if (fitting === undefined) return null;
  const { conditionnements, reste } = splitIntoPackagings(stock, fitting.quantiteBase);
  const head = `${conditionnements} ${pluralize(fitting.nom, conditionnements)}`;
  return reste > 0
    ? `${head} + ${formatQuantity(reste)} ${pluralize(unitName, reste)}`
    : head;
}
