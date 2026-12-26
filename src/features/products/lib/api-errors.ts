import { isApiError } from "@/lib/api/errors";
import { apiFieldErrors } from "@/lib/validation";
import type { ProductFormValues } from "./form-model";

interface Handlers {
  /** Pose une erreur sous un champ du formulaire. */
  setFieldError: (name: keyof ProductFormValues, message: string) => void;
  /** Affiche une erreur au-dessus du formulaire. */
  setFormError: (message: string) => void;
  /** Texte français d'un code de saisie (« text.too-long »). */
  message: (code: string) => string;
  generic: string;
}

/**
 * Où montrer l'erreur de l'API : le nom pris en haut du formulaire, le code-barres ou les décimales
 * sur leur champ, un refus de saisie (`VALIDATION_ERROR`) sur le champ que l'API désigne.
 */
export function showProductApiError(error: unknown, handlers: Handlers): void {
  if (isApiError(error) && error.code === "NAME_ALREADY_USED") {
    handlers.setFormError(error.message);
  } else if (isApiError(error) && error.code === "BARCODE_ALREADY_USED") {
    handlers.setFieldError("codeBarres", error.message);
  } else if (isApiError(error) && error.code === "DECIMAL_NOT_ALLOWED") {
    handlers.setFieldError("seuilAlerte", error.message);
  } else {
    const fields = apiFieldErrors(error);
    for (const { field, code } of fields) {
      handlers.setFieldError(field as keyof ProductFormValues, handlers.message(code));
    }
    if (fields.length === 0) handlers.setFormError(handlers.generic);
  }
}
