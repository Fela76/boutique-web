"use client";

import { useTranslations } from "next-intl";
import { apiFieldErrors, fieldMessage } from "./messages";

/**
 * Traduit un refus de saisie (code du catalogue) en français.
 * `message(code)` : texte sous un champ ; `summary(error)` : texte d'un refus de l'API sans champ
 * connu du formulaire (un `VALIDATION_ERROR` dont on ne sait pas placer le champ).
 */
export function useFieldMessage() {
  const t = useTranslations("saisie");
  const message = (code: string | undefined): string => fieldMessage(t, code);
  const summary = (error: unknown): string | null => {
    const first = apiFieldErrors(error)[0];
    return first === undefined ? null : message(first.code);
  };
  /** Comme `message`, mais `null` quand il n'y a pas d'erreur (champ valide). */
  const messageOrNull = (code: string | undefined): string | null =>
    code === undefined ? null : message(code);
  return { message, messageOrNull, summary };
}
