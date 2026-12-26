import { describe, expect, it } from "vitest";
import { EMPTY_QUICK, toQuickPayload, validateQuick } from "./quick-add-model";

const filled = { ...EMPTY_QUICK, nom: "Lait", unitId: "u1", quantite: "12" };

describe("validateQuick", () => {
  it("accepte le strict minimum : nom, unité, quantité", () => {
    expect(validateQuick(filled, false)).toEqual({});
  });

  it("demande le nom, l'unité et la quantité", () => {
    expect(validateQuick(EMPTY_QUICK, false)).toEqual({
      nom: "text.required",
      unitId: "unite",
      quantite: "quantite",
    });
  });

  it("accepte 0 (rien en rayon pour l'instant)", () => {
    expect(validateQuick({ ...filled, quantite: "0" }, false)).toEqual({});
  });

  it("refuse une quantité à virgule pour une unité entière, l'accepte pour un kilo", () => {
    expect(validateQuick({ ...filled, quantite: "2,5" }, false).quantite).toBe("entier");
    expect(validateQuick({ ...filled, quantite: "2,5" }, true)).toEqual({});
  });

  it("refuse un prix qui n'est pas un montant", () => {
    expect(validateQuick({ ...filled, prixVente: "abc" }, false).prixVente).toBe(
      "montant",
    );
  });
});

describe("toQuickPayload", () => {
  it("n'envoie aucun prix quand la personne n'a pas le droit (vendeur)", () => {
    const payload = toQuickPayload(
      { ...filled, prixVente: "5000", prixAchat: "3000" },
      { sellPrice: false, cost: false },
    );
    expect(payload).not.toHaveProperty("prixVente");
    expect(payload).not.toHaveProperty("prixAchat");
    expect(payload.quantite).toBe(12);
  });

  it("envoie les prix du patron et laisse de côté ce qui est vide", () => {
    const payload = toQuickPayload(
      { ...filled, prixVente: "5 000", prixAchat: "3000" },
      { sellPrice: true, cost: true },
    );
    expect(payload.prixVente).toBe(5000);
    expect(payload.prixAchat).toBe(3000);
    expect(payload).not.toHaveProperty("codeBarres");
    expect(payload).not.toHaveProperty("seuilAlerte");
  });
});
