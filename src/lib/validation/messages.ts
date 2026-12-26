/**
 * Du code de message au texte français, et des erreurs de l'API aux champs du formulaire.
 * Les textes sont dans `messages/fr.json`, section `saisie.codes` (une clé par code).
 */
import { ApiError } from "@/lib/api/errors";
import { isMessageCode, type MessageCodeValue } from "./rules";

/** « phone.invalid » → clé de traduction « saisie.codes.phone.invalid ». */
export function messageKey(code: MessageCodeValue): string {
  return `codes.${code}`;
}

/** Traducteur de la section `saisie` (`useTranslations("saisie")`). */
export type SaisieTranslator = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/** Valeurs à glisser dans un message (« 2 à 80 caractères »). */
export type LimitValues = Record<string, string | number>;

/**
 * Le texte d'un refus. Un message qui n'est pas un code du catalogue (message libre de l'API,
 * texte zod par défaut) est remplacé par le message générique : on ne montre jamais un texte brut.
 */
export function fieldMessage(
  t: SaisieTranslator,
  message: string | undefined,
  values: LimitValues = {},
): string {
  if (message !== undefined && isMessageCode(message)) {
    return t(messageKey(message), values);
  }
  return t("generique");
}

export interface FieldError {
  field: string;
  code: MessageCodeValue;
}

/** Les erreurs par champ d'un `VALIDATION_ERROR` de l'API (`details.fields`), sinon liste vide. */
export function apiFieldErrors(error: unknown): FieldError[] {
  if (!(error instanceof ApiError) || error.code !== "VALIDATION_ERROR") return [];
  const fields = error.details?.fields;
  if (!Array.isArray(fields)) return [];
  const result: FieldError[] = [];
  for (const entry of fields) {
    if (typeof entry !== "object" || entry === null) continue;
    const { field, code } = entry as { field?: unknown; code?: unknown };
    if (typeof field === "string" && isMessageCode(code)) {
      result.push({ field, code });
    }
  }
  return result;
}

/**
 * Pose chaque erreur de l'API sous le bon champ. `names` traduit le nom côté API vers le nom du
 * champ du formulaire (« telephone » → « phone ») quand ils diffèrent. Rend `true` si au moins une
 * erreur a trouvé son champ (l'écran n'affiche alors pas de bandeau générique).
 */
export function applyApiFieldErrors(
  error: unknown,
  setError: (name: string, error: { type: string; message: string }) => void,
  knownFields: readonly string[],
  names: Readonly<Record<string, string>> = {},
): boolean {
  let placed = false;
  for (const { field, code } of apiFieldErrors(error)) {
    const name = names[field] ?? field;
    if (knownFields.includes(name)) {
      setError(name, { type: "server", message: code });
      placed = true;
    }
  }
  return placed;
}
