/**
 * Catalogue des règles de saisie du web. Il reprend À L'IDENTIQUE celui de l'API
 * (`boutique-api/src/common/validation/rules.ts`) : un champ accepté ici l'est aussi par le
 * serveur, et un refus du serveur porte le même code que celui d'ici. Le web GUIDE (il montre
 * le problème sous le champ), l'API BLOQUE (elle ne fait jamais confiance au web).
 *
 * Un code publié est un contrat : on ne le renomme pas.
 */

export const MAX_AMOUNT = 1_000_000_000_000;
export const MAX_QUANTITY = 1_000_000;
export const QUANTITY_DECIMALS = 3;
export const PERCENT_DECIMALS = 2;

export const LIMITS = {
  personName: { min: 2, max: 80 },
  commercialName: { min: 2, max: 120 },
  unitName: { min: 1, max: 40 },
  shortText: { min: 3, max: 200 },
  longText: { min: 0, max: 500 },
  reference: { min: 0, max: 60 },
  identifiant: { min: 3, max: 32 },
  password: { min: 8, max: 128 },
  loginPassword: { min: 1, max: 128 },
  barcode: { min: 4, max: 32 },
  email: { max: 120 },
  legalId: { min: 5, max: 40 },
  search: { max: 100 },
} as const;

export const FOREIGN_PHONE_DIGITS = { min: 8, max: 15 } as const;
export const GUINEA_DIAL_CODE = "224";
/** Longueur maximale qu'on laisse taper dans un champ téléphone (« +224 622 00 00 01 » avec séparateurs). */
export const PHONE_INPUT_MAX = 24;

export const EARLIEST_BUSINESS_DATE = "2020-01-01";
export const FUTURE_TOLERANCE_DAYS = 1;
export const MAX_EXPIRY_YEARS = 10;

export const MessageCode = {
  textType: "text.type",
  textRequired: "text.required",
  textTooShort: "text.too-short",
  textTooLong: "text.too-long",
  textTags: "text.tags",
  nameInvalidChar: "name.invalid-char",
  nameNoLetter: "name.no-letter",
  nameFormula: "name.formula",
  phoneInvalid: "phone.invalid",
  identifiantInvalid: "identifiant.invalid",
  passwordTooShort: "password.too-short",
  passwordTooLong: "password.too-long",
  passwordOnlySpaces: "password.only-spaces",
  passwordWeak: "password.weak",
  passwordSameAsLogin: "password.same-as-login",
  amountInvalid: "amount.invalid",
  amountMin: "amount.min",
  amountMax: "amount.max",
  quantityInvalid: "quantity.invalid",
  quantityMin: "quantity.min",
  quantityMax: "quantity.max",
  quantityDecimals: "quantity.decimals",
  percentInvalid: "percent.invalid",
  barcodeInvalid: "barcode.invalid",
  barcodeChecksum: "barcode.checksum",
  emailInvalid: "email.invalid",
  codeInvalid: "code.invalid",
  legalIdInvalid: "legal-id.invalid",
  dateInvalid: "date.invalid",
  dateTooOld: "date.too-old",
  dateFuture: "date.future",
  dateRange: "date.range",
  imageInvalid: "image.invalid",
  imageTooLarge: "image.too-large",
  objectTooLarge: "object.too-large",
} as const;

export type MessageCodeValue = (typeof MessageCode)[keyof typeof MessageCode];

const KNOWN_CODES: ReadonlySet<string> = new Set(Object.values(MessageCode));

/** Le texte est-il un code de message du catalogue (et non un message libre) ? */
export function isMessageCode(value: unknown): value is MessageCodeValue {
  return typeof value === "string" && KNOWN_CODES.has(value);
}
