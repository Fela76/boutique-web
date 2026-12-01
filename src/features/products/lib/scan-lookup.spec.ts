import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { lookupProductByCode, scanMessageKey, type LookupDeps } from "./scan-lookup";

function deps(partial: Partial<LookupDeps> = {}): LookupDeps {
  return {
    findLocal: vi.fn().mockResolvedValue(null),
    findOnServer: vi.fn().mockResolvedValue(null),
    ...partial,
  };
}

const offline = () =>
  new ApiError({ status: 0, code: "NETWORK", message: "Pas de connexion." });

describe("lookupProductByCode", () => {
  it("trouve d'abord sur l'appareil, sans déranger le serveur", async () => {
    const d = deps({
      findLocal: vi.fn().mockResolvedValue({ productId: "p1", packagingName: null }),
    });

    const result = await lookupProductByCode("6001234567890", d);

    expect(result).toEqual({ kind: "found", productId: "p1", packagingName: null });
    expect(d.findOnServer).not.toHaveBeenCalled();
  });

  it("garde le nom du carton quand c'est le code d'un conditionnement", async () => {
    const d = deps({
      findLocal: vi.fn().mockResolvedValue({ productId: "p1", packagingName: "Carton" }),
    });

    expect(await lookupProductByCode("6009999999990", d)).toMatchObject({
      kind: "found",
      packagingName: "Carton",
    });
  });

  it("ignore les espaces et retours à la ligne autour du code", async () => {
    const d = deps();

    await lookupProductByCode(" 6001234567890\n", d);

    expect(d.findLocal).toHaveBeenCalledWith("6001234567890");
  });

  it("cherche sur le serveur ce que la copie ne connaît pas : un produit créé à l'instant", async () => {
    const d = deps({
      findOnServer: vi.fn().mockResolvedValue({ productId: "p9", packagingName: null }),
    });

    expect(await lookupProductByCode("6001234567890", d)).toEqual({
      kind: "found",
      productId: "p9",
      packagingName: null,
    });
  });

  it("un code connu de personne : introuvable, en ligne", async () => {
    expect(await lookupProductByCode("0000", deps())).toEqual({
      kind: "notFound",
      code: "0000",
      offline: false,
    });
  });

  it("sans réseau et absent de la copie : introuvable, mais on le dit hors ligne", async () => {
    const d = deps({ findOnServer: vi.fn().mockRejectedValue(offline()) });

    expect(await lookupProductByCode("0000", d)).toEqual({
      kind: "notFound",
      code: "0000",
      offline: true,
    });
  });

  it("une panne du serveur n'est pas « introuvable »", async () => {
    const d = deps({
      findOnServer: vi
        .fn()
        .mockRejectedValue(new ApiError({ status: 500, message: "Erreur" })),
    });

    expect(await lookupProductByCode("0000", d)).toEqual({ kind: "error", code: "0000" });
  });

  it("un code vide ne cherche rien", async () => {
    const d = deps();

    expect(await lookupProductByCode("   ", d)).toMatchObject({ kind: "notFound" });
    expect(d.findLocal).not.toHaveBeenCalled();
    expect(d.findOnServer).not.toHaveBeenCalled();
  });
});

describe("scanMessageKey", () => {
  it("choisit le bon texte selon l'échec", () => {
    expect(scanMessageKey({ kind: "notFound", code: "1", offline: false })).toBe(
      "introuvable",
    );
    expect(scanMessageKey({ kind: "notFound", code: "1", offline: true })).toBe(
      "introuvableHorsLigne",
    );
    expect(scanMessageKey({ kind: "error", code: "1" })).toBe("erreur");
  });
});
