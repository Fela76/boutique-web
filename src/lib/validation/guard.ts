/**
 * Garde de frappe d'un champ : à chaque changement (frappe ou collage), le texte est nettoyé selon
 * le TYPE du champ avant d'arriver au formulaire. Le serveur bloque de toute façon ; ici on guide.
 */
import {
  charCounter,
  INPUT_ATTRS,
  sanitizeAmountInput,
  sanitizeBarcodeInput,
  sanitizeCodeInput,
  sanitizeEmailInput,
  sanitizeIdentifiantInput,
  sanitizeLegalIdInput,
  sanitizePercentInput,
  sanitizeQuantityText,
  sanitizeTextInput,
} from "./input";
import { PHONE_INPUT_MAX, LIMITS } from "./rules";
import { sanitizePhoneInput } from "./phone";

export type InputKind =
  | "amount"
  | "quantity"
  | "integer"
  | "percent"
  | "phone"
  | "barcode"
  | "email"
  | "identifiant"
  | "code"
  | "legalId"
  | "personName"
  | "commercialName"
  | "text"
  | "search";

interface GuardSpec {
  clean: (text: string, max: number) => string;
  attrs: {
    inputMode?: "numeric" | "decimal" | "tel" | "email" | "text";
    autoComplete?: string;
  };
  max: number;
}

const GUARDS: Record<InputKind, GuardSpec> = {
  amount: {
    clean: (t) => sanitizeAmountInput(t),
    attrs: INPUT_ATTRS.amount,
    max: INPUT_ATTRS.amount.maxLength,
  },
  quantity: {
    clean: (t) => sanitizeQuantityText(t, true),
    attrs: INPUT_ATTRS.quantity,
    max: INPUT_ATTRS.quantity.maxLength,
  },
  integer: {
    clean: (t) => sanitizeQuantityText(t, false),
    attrs: { inputMode: "numeric", autoComplete: "off" },
    max: 9,
  },
  percent: {
    clean: (t) => sanitizePercentInput(t),
    attrs: INPUT_ATTRS.percent,
    max: INPUT_ATTRS.percent.maxLength,
  },
  phone: {
    clean: (t) => sanitizePhoneInput(t),
    attrs: INPUT_ATTRS.phone,
    max: PHONE_INPUT_MAX,
  },
  barcode: {
    clean: (t) => sanitizeBarcodeInput(t),
    attrs: INPUT_ATTRS.barcode,
    max: LIMITS.barcode.max,
  },
  email: {
    clean: (t) => sanitizeEmailInput(t),
    attrs: INPUT_ATTRS.email,
    max: LIMITS.email.max,
  },
  identifiant: {
    clean: (t) => sanitizeIdentifiantInput(t),
    attrs: INPUT_ATTRS.identifiant,
    max: 40,
  },
  code: {
    clean: (t) => sanitizeCodeInput(t),
    attrs: INPUT_ATTRS.code,
    max: INPUT_ATTRS.code.maxLength,
  },
  legalId: {
    clean: (t) => sanitizeLegalIdInput(t),
    attrs: { autoComplete: "off" },
    max: LIMITS.legalId.max,
  },
  personName: {
    clean: (t, m) => sanitizeTextInput(t, m),
    attrs: { autoComplete: "name" },
    max: LIMITS.personName.max,
  },
  commercialName: {
    clean: (t, m) => sanitizeTextInput(t, m),
    attrs: { autoComplete: "off" },
    max: LIMITS.commercialName.max,
  },
  text: {
    clean: (t, m) => sanitizeTextInput(t, m),
    attrs: { autoComplete: "off" },
    max: LIMITS.shortText.max,
  },
  search: {
    clean: (t, m) => sanitizeTextInput(t, m),
    attrs: { autoComplete: "off" },
    max: LIMITS.search.max,
  },
};

/** Le texte qui doit rester dans le champ après ce que l'utilisateur vient de taper ou coller. */
export function guardValue(kind: InputKind, text: string, max?: number): string {
  const spec = GUARDS[kind];
  const limit = max ?? spec.max;
  return spec.clean(text, limit).slice(0, limit);
}

/** Les attributs HTML du champ (clavier adapté, remplissage automatique, longueur maximale). */
export function guardAttrs(kind: InputKind, max?: number) {
  const spec = GUARDS[kind];
  return { ...spec.attrs, maxLength: max ?? spec.max };
}

export { charCounter };
