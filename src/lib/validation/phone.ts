import { FOREIGN_PHONE_DIGITS, GUINEA_DIAL_CODE } from "./rules";

const GUINEA_NATIONAL = /^[63]\d{8}$/;
const SEPARATORS = /[\s.\-()]/g;

export interface PhoneParts {
  /** Forme enregistrée : « +224622000001 » ou « +221771234567 ». */
  e164: string;
  guinean: boolean;
  /** Les 9 chiffres d'un numéro guinéen ; sinon `null`. */
  national: string | null;
}

function guinean(national: string): PhoneParts {
  return { e164: `+${GUINEA_DIAL_CODE}${national}`, guinean: true, national };
}

function guineanWithDialCode(digits: string): PhoneParts | null {
  const national = digits.slice(GUINEA_DIAL_CODE.length);
  return GUINEA_NATIONAL.test(national) ? guinean(national) : null;
}

/** Lit un téléphone saisi (mêmes règles que l'API) ; `null` s'il n'est pas valide. */
export function parsePhone(raw: string): PhoneParts | null {
  let text = raw.replace(SEPARATORS, "");
  if (text.startsWith("00")) {
    text = `+${text.slice(2)}`;
  }
  const plus = text.startsWith("+");
  const digits = plus ? text.slice(1) : text;
  if (!/^\d+$/.test(digits)) {
    return null;
  }
  if (!plus) {
    if (GUINEA_NATIONAL.test(digits)) {
      return guinean(digits);
    }
    return digits.startsWith(GUINEA_DIAL_CODE) ? guineanWithDialCode(digits) : null;
  }
  if (digits.startsWith(GUINEA_DIAL_CODE)) {
    return guineanWithDialCode(digits);
  }
  if (digits.startsWith("0")) {
    return null;
  }
  if (
    digits.length < FOREIGN_PHONE_DIGITS.min ||
    digits.length > FOREIGN_PHONE_DIGITS.max
  ) {
    return null;
  }
  return { e164: `+${digits}`, guinean: false, national: null };
}

export function isValidPhone(raw: string): boolean {
  return parsePhone(raw) !== null;
}

/** La forme enregistrée d'un téléphone valide ; un texte invalide est rendu tel quel. */
export function normalizePhone(raw: string): string {
  return parsePhone(raw)?.e164 ?? raw;
}

/**
 * Garde pendant la frappe ce qui peut faire un téléphone : chiffres, un « + » au début, espaces,
 * points, tirets, parenthèses. Un collage « Tél : +224 622-00-00-01 » donne « +224 622-00-00-01 ».
 */
export function sanitizePhoneInput(text: string): string {
  const kept = text.replace(/[^\d+\s.\-()]/g, "");
  const plus = kept.trimStart().startsWith("+");
  const rest = kept.replace(/\+/g, "").replace(/\s{2,}/g, " ");
  return (plus ? "+" : "") + rest.trimStart();
}
