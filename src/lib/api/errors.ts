/**
 * Erreur d'API typée. On branche le comportement sur `code`, jamais sur le
 * texte de `message` (voir boutique-api/docs/error-codes.md).
 */
export const API_ERROR_CODES = [
  "LOGIN_TEMPORARILY_LOCKED",
  "MUST_CHANGE_PASSWORD",
  "DEVICE_NOT_REGISTERED",
  "IDENTIFIANT_ALREADY_USED",
  "BARCODE_ALREADY_USED",
  "PACKAGING_INVALID_QUANTITY",
  "DECIMAL_NOT_ALLOWED",
  "NAME_ALREADY_USED",
  "PRODUCT_NAME_EXISTS",
  "REASON_INVALID",
  "MOVEMENT_ALREADY_REVERSED",
  "MOVEMENT_NOT_REVERSIBLE",
  "INVENTORY_CLOSED",
  "INVENTORY_ALREADY_OPEN",
  "RECEPTION_EXCEEDS_ORDERED",
  "DISCOUNT_ABOVE_LIMIT",
  "SALE_ALREADY_CANCELLED",
  "PAYMENT_EXCEEDS_DEBT",
  "ANOMALY_ALREADY_RESOLVED",
  "EXPENSE_CANCELLED",
  "CANNOT_DELETE_HAS_HISTORY",
  "PURCHASE_NOT_EDITABLE",
  "ACCOUNT_DISABLED",
  "DEVICE_REVOKED",
  "DEVICE_LIMIT_REACHED",
  "PAYMENT_METHOD_DISABLED",
  "IMAGE_TOO_LARGE",
  "IMAGE_INVALID",
  "WRONG_PASSWORD",
  "EMAIL_NOT_ALLOWED",
  "EMAIL_ALREADY_USED",
  "EMAIL_CODE_INVALID",
  "EMAIL_CODE_EXPIRED",
  "EMAIL_CODE_TOO_MANY",
  "MAIL_UNAVAILABLE",
  "RESET_LINK_INVALID",
  "VALIDATION_ERROR",
  // Posé par le proxy Next.js quand l'API ne répond pas.
  "BACKEND_UNREACHABLE",
  // Posé par le client quand le réseau est coupé.
  "NETWORK",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | undefined;
  readonly details: Record<string, unknown> | undefined;
  /** Messages de validation, un par champ fautif. */
  readonly messages: readonly string[];

  constructor(params: {
    status: number;
    message: string | readonly string[];
    code?: string | undefined;
    details?: Record<string, unknown> | undefined;
  }) {
    const messages =
      typeof params.message === "string" ? [params.message] : params.message;
    super(messages[0] ?? "Erreur");
    this.name = "ApiError";
    this.status = params.status;
    this.code = isKnownCode(params.code) ? params.code : undefined;
    this.details = params.details;
    this.messages = messages;
  }
}

function isKnownCode(code: string | undefined): code is ApiErrorCode {
  return code !== undefined && (API_ERROR_CODES as readonly string[]).includes(code);
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/**
 * Le serveur est injoignable : le téléphone n'a pas de réseau (`NETWORK`) ou le
 * web n'arrive pas à joindre l'API (`BACKEND_UNREACHABLE`). Les écrans qui ont
 * une copie locale s'en servent alors, au lieu d'afficher une erreur.
 */
export function isOfflineError(value: unknown): boolean {
  return (
    isApiError(value) &&
    (value.code === "NETWORK" || value.code === "BACKEND_UNREACHABLE")
  );
}
