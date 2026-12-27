/**
 * Verdicts de saisie (miroir de `text-rules.ts`, `numbers.ts`, `barcode.ts`, `password.ts`,
 * `identifiant.ts` de l'API). Chaque fonction rend un code de message, ou `null` si c'est valide.
 */
import { parsePhone } from "./phone";
import {
  LIMITS,
  MAX_AMOUNT,
  MAX_QUANTITY,
  MessageCode,
  PERCENT_DECIMALS,
  QUANTITY_DECIMALS,
  type MessageCodeValue,
} from "./rules";

export type TextKind = "personName" | "commercialName" | "free" | "reference";

export interface TextRule {
  kind: TextKind;
  min: number;
  max: number;
  allowEmpty?: boolean;
  multiline?: boolean;
}

const PERSON_NAME = /^[\p{L}\p{M}'’.\- ]+$/u;
const STARTS_WITH_LETTER = /^\p{L}/u;
const COMMERCIAL_NAME = /^[\p{L}\p{M}\p{Nd}.,\-'’/()%+&×°#:" ]+$/u;
const TAG = /<[A-Za-z/!?]/;
const FORMULA_START = /^[=+\-@]/;
const REFERENCE = /^[A-Za-z0-9\-_/ ]*$/;
const LOGIN = /^[a-z0-9._-]+$/;

/** Les règles par type de texte (mêmes valeurs que l'API). */
export const TEXT_RULES = {
  personName: { kind: "personName", ...LIMITS.personName },
  commercialName: { kind: "commercialName", ...LIMITS.commercialName },
  unitName: { kind: "commercialName", ...LIMITS.unitName },
  shortText: { kind: "free", ...LIMITS.shortText },
  longText: { kind: "free", ...LIMITS.longText, allowEmpty: true, multiline: true },
  reference: { kind: "reference", ...LIMITS.reference, allowEmpty: true },
} as const satisfies Record<string, TextRule>;

function countLetters(text: string): number {
  return (text.match(/\p{L}/gu) ?? []).length;
}

function checkPersonName(value: string): MessageCodeValue | null {
  if (!PERSON_NAME.test(value)) return MessageCode.nameInvalidChar;
  if (countLetters(value) < 2) return MessageCode.nameNoLetter;
  return STARTS_WITH_LETTER.test(value) ? null : MessageCode.nameInvalidChar;
}

function checkCommercialName(value: string): MessageCodeValue | null {
  if (FORMULA_START.test(value)) return MessageCode.nameFormula;
  if (!COMMERCIAL_NAME.test(value)) return MessageCode.nameInvalidChar;
  return countLetters(value) >= 1 ? null : MessageCode.nameNoLetter;
}

function checkLength(value: string, rule: TextRule): MessageCodeValue | null {
  if (value.length > rule.max) return MessageCode.textTooLong;
  return value.length < rule.min ? MessageCode.textTooShort : null;
}

/** Juge un texte DÉJÀ nettoyé (voir `cleanText`). */
export function checkText(value: string, rule: TextRule): MessageCodeValue | null {
  if (value === "") {
    return rule.allowEmpty === true ? null : MessageCode.textRequired;
  }
  const length = checkLength(value, rule);
  if (length !== null) return length;
  switch (rule.kind) {
    case "personName":
      return checkPersonName(value);
    case "commercialName":
      return checkCommercialName(value);
    case "reference":
      return REFERENCE.test(value) ? null : MessageCode.nameInvalidChar;
    case "free":
      return TAG.test(value) ? MessageCode.textTags : null;
  }
}

/** Forme enregistrée d'un identifiant : minuscules ; un téléphone valide devient ses chiffres. */
export function normalizeIdentifiant(text: string): string {
  const phone = parsePhone(text);
  if (phone !== null) return phone.national ?? phone.e164;
  return text.toLowerCase();
}

/** Juge un identifiant déjà normalisé. */
export function checkIdentifiant(value: string): MessageCodeValue | null {
  const { min, max } = LIMITS.identifiant;
  if (LOGIN.test(value) && value.length >= min && value.length <= max) return null;
  return value.startsWith("+") && parsePhone(value) !== null
    ? null
    : MessageCode.identifiantInvalid;
}

/** Nouveau mot de passe : 8 à 128, une lettre ET un chiffre, pas que des espaces, ≠ identifiant. */
export function checkNewPassword(
  value: string,
  identifiant?: string,
): MessageCodeValue | null {
  if (value.trim() === "") return MessageCode.passwordOnlySpaces;
  if (value.length < LIMITS.password.min) return MessageCode.passwordTooShort;
  if (value.length > LIMITS.password.max) return MessageCode.passwordTooLong;
  if (!/\p{L}/u.test(value) || !/\p{Nd}/u.test(value)) return MessageCode.passwordWeak;
  if (
    identifiant !== undefined &&
    identifiant.trim() !== "" &&
    identifiant.trim().toLowerCase() === value.trim().toLowerCase()
  ) {
    return MessageCode.passwordSameAsLogin;
  }
  return null;
}

function decimalsOf(value: number): number | null {
  const text = String(value);
  if (/e/i.test(text)) return null;
  return text.split(".")[1]?.length ?? 0;
}

/** Montant en GNF : entier sûr, ≥ `min`, ≤ `MAX_AMOUNT`. */
export function checkAmount(value: number, min: 0 | 1 = 1): MessageCodeValue | null {
  if (!Number.isSafeInteger(value)) return MessageCode.amountInvalid;
  if (value < min) return MessageCode.amountMin;
  return value > MAX_AMOUNT ? MessageCode.amountMax : null;
}

/** Quantité : 3 décimales au plus, > 0 (ou ≥ 0), ≤ 1 000 000. */
export function checkQuantity(
  value: number,
  min: "positive" | "zero" = "positive",
): MessageCodeValue | null {
  if (!Number.isFinite(value)) return MessageCode.quantityInvalid;
  const decimals = decimalsOf(value);
  if (decimals === null || decimals > QUANTITY_DECIMALS)
    return MessageCode.quantityDecimals;
  if (min === "positive" ? value <= 0 : value < 0) return MessageCode.quantityMin;
  return value > MAX_QUANTITY ? MessageCode.quantityMax : null;
}

/** Pourcentage : 0 à 100, 2 décimales au plus. */
export function checkPercent(value: number): MessageCodeValue | null {
  if (!Number.isFinite(value)) return MessageCode.percentInvalid;
  const decimals = decimalsOf(value);
  if (decimals === null || decimals > PERCENT_DECIMALS || value < 0 || value > 100) {
    return MessageCode.percentInvalid;
  }
  return null;
}

const BARCODE_ALLOWED = /^[A-Za-z0-9-]+$/;
const CHECKED_LENGTHS = new Set([8, 12, 13, 14]);

/** Clé de contrôle GS1 (EAN-8, UPC-A, EAN-13, ITF-14). */
export function hasValidGs1Checksum(digits: string): boolean {
  if (!/^\d+$/.test(digits) || digits.length < 2) return false;
  const body = digits.slice(0, -1);
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    const digit = Number(body[body.length - 1 - i]);
    sum += i % 2 === 0 ? digit * 3 : digit;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

export type BarcodeVerdict = "ok" | "invalid" | "checksum";

export function checkBarcode(value: string): BarcodeVerdict {
  if (
    value.length < LIMITS.barcode.min ||
    value.length > LIMITS.barcode.max ||
    !BARCODE_ALLOWED.test(value)
  ) {
    return "invalid";
  }
  if (/^\d+$/.test(value) && CHECKED_LENGTHS.has(value.length)) {
    return hasValidGs1Checksum(value) ? "ok" : "checksum";
  }
  return "ok";
}

export function barcodeCode(verdict: BarcodeVerdict): MessageCodeValue | null {
  if (verdict === "ok") return null;
  return verdict === "checksum"
    ? MessageCode.barcodeChecksum
    : MessageCode.barcodeInvalid;
}

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

/** E-mail (déjà en minuscules) : forme valide, 120 caractères au plus. */
export function checkEmail(value: string): MessageCodeValue | null {
  const local = value.split("@")[0] ?? "";
  const dotsOk = !local.startsWith(".") && !local.endsWith(".") && !value.includes("..");
  return value.length <= LIMITS.email.max && EMAIL.test(value) && dotsOk
    ? null
    : MessageCode.emailInvalid;
}

const LEGAL_ID = /^[A-Z0-9./\- ]+$/;

/** RCCM ou NIF (déjà en majuscules) : 5 à 40 caractères `A-Z 0-9 . / -` et espace. */
export function checkLegalId(value: string): MessageCodeValue | null {
  const { min, max } = LIMITS.legalId;
  return value.length >= min && value.length <= max && LEGAL_ID.test(value)
    ? null
    : MessageCode.legalIdInvalid;
}

/** Code à usage unique reçu par e-mail : exactement six chiffres. */
export function checkCode(value: string): MessageCodeValue | null {
  return /^\d{6}$/.test(value) ? null : MessageCode.codeInvalid;
}
