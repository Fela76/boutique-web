/**
 * Saisie d'une quantité au clavier : « 2,5 » ou « 2.5 », trois décimales au
 * plus. Une unité qui ne se divise pas (pièce, carton) n'accepte que des entiers.
 */

/** Garde ce qui peut faire une quantité pendant la frappe (chiffres, une virgule). */
export function sanitizeQuantityInput(text: string, decimal: boolean): string {
  return capQuantity(sanitizeRaw(text, decimal));
}

/** Une quantité ne dépasse pas 1 000 000 (même plafond que l'API) : le chiffre en trop n'est pas pris. */
function capQuantity(text: string): string {
  let result = text;
  while (result !== "" && Number(result.replace(",", ".")) > 1_000_000) {
    result = result.slice(0, -1);
  }
  return result;
}

function sanitizeRaw(text: string, decimal: boolean): string {
  const unified = text.replace(/\./g, ",");
  if (!decimal) {
    return unified.replace(/\D/g, "");
  }
  const cleaned = unified.replace(/[^\d,]/g, "");
  const comma = cleaned.indexOf(",");
  if (comma === -1) return cleaned;
  const whole = cleaned.slice(0, comma);
  const fraction = cleaned
    .slice(comma + 1)
    .replace(/,/g, "")
    .slice(0, 3);
  return `${whole === "" ? "0" : whole},${fraction}`;
}

/** « 2,5 » → 2.5 ; texte vide ou incomplet → `null`. */
export function parseQuantityInput(text: string): number | null {
  const trimmed = text.trim().replace(",", ".");
  if (trimmed === "" || !/^\d+(\.\d{0,3})?$/.test(trimmed)) {
    return null;
  }
  return Number(trimmed);
}

/** Valeur d'une quantité au coût de revient, arrondie au franc. */
export function valueAtCost(quantity: number, unitCost: number): number {
  return Math.round(quantity * unitCost);
}
