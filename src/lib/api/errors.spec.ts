import { describe, expect, it } from "vitest";
import { ApiError, isOfflineError } from "./errors";

describe("isOfflineError", () => {
  it("reconnaît un réseau coupé et une API injoignable", () => {
    expect(
      isOfflineError(new ApiError({ status: 0, code: "NETWORK", message: "x" })),
    ).toBe(true);
    expect(
      isOfflineError(
        new ApiError({ status: 503, code: "BACKEND_UNREACHABLE", message: "x" }),
      ),
    ).toBe(true);
  });

  it("ne confond pas avec une vraie réponse d'erreur du serveur", () => {
    expect(
      isOfflineError(new ApiError({ status: 404, message: "Produit introuvable." })),
    ).toBe(false);
    expect(isOfflineError(new ApiError({ status: 500, message: "Erreur" }))).toBe(false);
    expect(
      isOfflineError(
        new ApiError({ status: 409, code: "BARCODE_ALREADY_USED", message: "x" }),
      ),
    ).toBe(false);
  });

  it("ne confond pas avec une erreur qui n'en est pas une", () => {
    expect(isOfflineError(new Error("réseau"))).toBe(false);
    expect(isOfflineError(null)).toBe(false);
  });
});
