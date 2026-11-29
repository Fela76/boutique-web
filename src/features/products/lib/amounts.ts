/**
 * Lecture des nombres saisis. Un champ de formulaire est du texte : « 125 000 »,
 * « 2,5 »… Ces fonctions le convertissent, ou renvoient `null` s'il est invalide.
 */

/** Montant en GNF entier, espaces tolérés : « 125 000 » → 125000. Vide ou invalide : `null`. */
export function parseAmount(text: string): number | null {
  const digits = text.replace(/[\s  ]/g, "");
  if (!/^\d{1,13}$/.test(digits)) return null;
  return Number(digits);
}

/** Quantité à 3 décimales au plus, virgule ou point : « 2,5 » → 2.5. Vide ou invalide : `null`. */
export function parseQuantity(text: string): number | null {
  const normalized = text.replace(/[\s  ]/g, "").replace(",", ".");
  if (!/^\d{1,9}(\.\d{1,3})?$/.test(normalized)) return null;
  return Number(normalized);
}

/** Vrai quand le champ est vide : un champ facultatif qu'on n'a pas rempli. */
export function isBlank(text: string): boolean {
  return text.trim() === "";
}
