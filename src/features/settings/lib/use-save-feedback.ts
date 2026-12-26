"use client";

import { useTranslations } from "next-intl";
import { useToast } from "@/components/shared/Toast";
import { isApiError } from "@/lib/api/errors";
import { useFieldMessage } from "@/lib/validation";

/** Le retour d'un enregistrement : toast « Enregistré », ou l'erreur (réseau coupé ou autre). */
export function useSaveFeedback(): {
  saved: () => void;
  failed: (error: unknown) => void;
  /** Attend la fin de l'enregistrement puis dit « Enregistré » ou l'erreur. */
  after: (saving: Promise<unknown>) => Promise<void>;
} {
  const t = useTranslations("enregistrement");
  const toast = useToast();
  const fieldText = useFieldMessage();
  const saved = (): void => toast.show(t("enregistre"));
  const failed = (error: unknown): void => {
    const offline = isApiError(error) && error.code === "NETWORK";
    toast.show(fieldText.summary(error) ?? t(offline ? "horsLigne" : "erreur"), "error");
  };
  return {
    saved,
    failed,
    after: async (saving) => {
      try {
        await saving;
        saved();
      } catch (error) {
        failed(error);
      }
    },
  };
}
