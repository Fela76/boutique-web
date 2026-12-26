/**
 * Règles d'un formulaire en texte (valeurs saisies telles quelles) : un tableau « champ → règle »
 * donne les erreurs à montrer (`validateForm`) et les valeurs prêtes à envoyer (`cleanValue`).
 * Les règles sont celles de l'API ; vide + `optional` = champ facultatif (envoyé en `null`).
 */
import {
  barcodeCode,
  checkBarcode,
  checkEmail,
  checkIdentifiant,
  checkLegalId,
  checkText,
  normalizeIdentifiant,
  TEXT_RULES,
  type TextRule,
} from "./checks";
import { normalizePhone, parsePhone } from "./phone";
import { MessageCode, type MessageCodeValue } from "./rules";
import { cleanText } from "./sanitize";

export type FieldRule = { optional?: boolean } & (
  | { type: "person" | "commercial" | "unit" | "short" | "reference" }
  | { type: "text"; max: number }
  | { type: "phone" | "email" | "legalId" | "barcode" | "identifiant" }
);

function textRuleOf(rule: FieldRule): TextRule {
  switch (rule.type) {
    case "person":
      return TEXT_RULES.personName;
    case "commercial":
      return TEXT_RULES.commercialName;
    case "unit":
      return TEXT_RULES.unitName;
    case "short":
      return TEXT_RULES.shortText;
    case "reference":
      return TEXT_RULES.reference;
    case "text":
      return { kind: "free", min: 0, max: rule.max, allowEmpty: true };
    default:
      return TEXT_RULES.shortText;
  }
}

/** La valeur nettoyée et mise sous sa forme enregistrée (téléphone +224…, e-mail en minuscules…). */
export function cleanValue(rule: FieldRule, raw: string): string {
  const text = cleanText(raw);
  switch (rule.type) {
    case "phone":
      return text === "" ? "" : normalizePhone(text);
    case "email":
      return text.toLowerCase();
    case "legalId":
      return text.toUpperCase();
    case "identifiant":
      return normalizeIdentifiant(text);
    default:
      return text;
  }
}

/** Le refus d'une saisie, ou `null`. */
export function verdictOf(rule: FieldRule, raw: string): MessageCodeValue | null {
  const text = cleanValue(rule, raw);
  if (text === "" && rule.type === "identifiant") return MessageCode.identifiantInvalid;
  if (text === "") {
    return rule.optional === true || rule.type === "text"
      ? null
      : MessageCode.textRequired;
  }
  switch (rule.type) {
    case "phone":
      return parsePhone(text) === null ? MessageCode.phoneInvalid : null;
    case "email":
      return checkEmail(text);
    case "legalId":
      return checkLegalId(text);
    case "barcode":
      return barcodeCode(checkBarcode(text));
    case "identifiant":
      return checkIdentifiant(text);
    default:
      return checkText(text, textRuleOf(rule));
  }
}

/** Les erreurs de tous les champs d'un formulaire. */
export function validateForm<K extends string>(
  values: Record<K, string>,
  rules: Record<K, FieldRule>,
): Partial<Record<K, MessageCodeValue>> {
  const errors: Partial<Record<K, MessageCodeValue>> = {};
  for (const field of Object.keys(rules) as K[]) {
    const verdict = verdictOf(rules[field], values[field]);
    if (verdict !== null) errors[field] = verdict;
  }
  return errors;
}

/** Valeur à envoyer : texte nettoyé, `null` si le champ est vide. */
export function valueOrNull(rule: FieldRule, raw: string): string | null {
  const cleaned = cleanValue(rule, raw);
  return cleaned === "" ? null : cleaned;
}
