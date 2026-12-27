/**
 * Aides de saisie : ce qui est permis PENDANT la frappe et au collage, pour guider (le serveur
 * bloque de toute façon). Chaque fonction rend le texte à afficher dans le champ.
 */
import { MAX_AMOUNT, MAX_QUANTITY, LIMITS } from "./rules";
import { cleanWhileTyping } from "./sanitize";

/** Retire les derniers caractères tant que le nombre écrit dépasse `max`. */
function trimToMax(text: string, max: number): string {
  let result = text;
  while (result !== "" && Number(result.replace(",", ".")) > max) {
    result = result.slice(0, -1);
  }
  return result;
}

/**
 * Montant : que des chiffres. « 12 000 GNF », « 12.000 » ou « 12 000 F » collés donnent 12000 ;
 * le chiffre qui ferait dépasser le plafond n'est pas pris.
 */
export function sanitizeAmountInput(text: string): string {
  return trimToMax(text.replace(/\D/g, "").replace(/^0+(?=\d)/, ""), MAX_AMOUNT);
}

/** « 12000 » → 12000 ; vide → `null`. */
export function parseAmountInput(text: string): number | null {
  const digits = text.replace(/\D/g, "");
  return digits === "" ? null : Number(digits);
}

/** Quantité : chiffres et une virgule, 3 décimales au plus (voir aussi `domain/quantity-input`). */
export function sanitizeQuantityText(text: string, decimal: boolean): string {
  const unified = text.replace(/\./g, ",");
  const cleaned = decimal ? unified.replace(/[^\d,]/g, "") : unified.replace(/\D/g, "");
  const comma = cleaned.indexOf(",");
  const joined =
    comma === -1
      ? cleaned
      : `${cleaned.slice(0, comma) || "0"},${cleaned
          .slice(comma + 1)
          .replace(/,/g, "")
          .slice(0, 3)}`;
  return trimToMax(joined, MAX_QUANTITY);
}

/** Pourcentage : chiffres et une virgule, 2 décimales au plus, 100 au plus. */
export function sanitizePercentInput(text: string): string {
  const unified = text.replace(/\./g, ",").replace(/[^\d,]/g, "");
  const comma = unified.indexOf(",");
  const joined =
    comma === -1
      ? unified
      : `${unified.slice(0, comma) || "0"},${unified
          .slice(comma + 1)
          .replace(/,/g, "")
          .slice(0, 2)}`;
  return trimToMax(joined, 100);
}

/** Code-barres : lettres, chiffres et tiret ; « 600 123 456 7899 » collé devient 6001234567899. */
export function sanitizeBarcodeInput(text: string): string {
  return text.replace(/[^A-Za-z0-9-]/g, "").slice(0, LIMITS.barcode.max);
}

/** Identifiant : minuscules et `a-z 0-9 . _ -` ; un téléphone (chiffres, +, espaces) reste lisible. */
export function sanitizeIdentifiantInput(text: string): string {
  return text.replace(/[^A-Za-z0-9._\-+ ()]/g, "").slice(0, 40);
}

/** Texte libre d'une ligne ou de plusieurs : retire contrôles et invisibles, coupe à `max`. */
export function sanitizeTextInput(text: string, max: number, multiline = false): string {
  return cleanWhileTyping(text, multiline).slice(0, max);
}

/** E-mail : sans espace, en minuscules. */
export function sanitizeEmailInput(text: string): string {
  return text.replace(/\s/g, "").toLowerCase().slice(0, LIMITS.email.max);
}

/** Code reçu par e-mail : six chiffres, rien d'autre (les espaces d'un « 123 456 » collé sont retirés). */
/** Nombre de chiffres d'un code reçu par e-mail. */
export const CODE_DIGITS = 6;

export function sanitizeCodeInput(text: string): string {
  return text.replace(/\D/g, "").slice(0, CODE_DIGITS);
}

/** RCCM / NIF : en majuscules, caractères permis seulement. */
export function sanitizeLegalIdInput(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9./\- ]/g, "")
    .replace(/\s{2,}/g, " ")
    .slice(0, LIMITS.legalId.max);
}

/** Texte restant avant la limite, pour le compteur d'un champ long (« 120/500 »). */
export function charCounter(text: string, max: number): string {
  return `${text.length}/${max}`;
}

/** Attributs HTML à poser sur un champ selon son type (jamais `type="number"`). */
export const INPUT_ATTRS = {
  amount: {
    inputMode: "numeric",
    autoComplete: "off",
    maxLength: String(MAX_AMOUNT).length + 4,
  },
  quantity: { inputMode: "decimal", autoComplete: "off", maxLength: 11 },
  percent: { inputMode: "decimal", autoComplete: "off", maxLength: 6 },
  phone: { inputMode: "tel", autoComplete: "tel", maxLength: 24 },
  barcode: { inputMode: "text", autoComplete: "off", maxLength: LIMITS.barcode.max },
  email: { inputMode: "email", autoComplete: "email", maxLength: LIMITS.email.max },
  identifiant: { inputMode: "text", autoComplete: "username", maxLength: 40 },
  code: { inputMode: "numeric", autoComplete: "one-time-code", maxLength: 6 },
} as const;
