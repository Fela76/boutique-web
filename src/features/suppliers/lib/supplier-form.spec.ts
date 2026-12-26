import { describe, expect, it } from "vitest";
import type { Supplier } from "../api/schemas";
import {
  EMPTY_VALUES,
  phoneDigits,
  toPayload,
  validateSupplier,
  valuesFromSupplier,
} from "./supplier-form";

const supplier: Supplier = {
  id: "s1",
  nom: "Grossiste Diallo",
  contact: "Mamadou",
  telephone: "622 00 00 00",
  quartier: null,
  adresse: null,
  email: "diallo@exemple.gn",
  actif: true,
  dette: 100000,
  achats: 2,
  createdAt: "2026-12-02T09:00:00.000Z",
};

describe("validateSupplier", () => {
  it("le nom de l'entreprise est le seul champ obligatoire", () => {
    expect(validateSupplier({ ...EMPTY_VALUES, nom: "Diallo" })).toEqual({});
    expect(validateSupplier(EMPTY_VALUES)).toEqual({ nom: "text.required" });
    expect(validateSupplier({ ...EMPTY_VALUES, nom: " A " })).toEqual({
      nom: "text.too-short",
    });
  });

  it("un e-mail donné doit en être un ; vide, c'est permis", () => {
    const base = { ...EMPTY_VALUES, nom: "Diallo" };

    expect(validateSupplier({ ...base, email: "" })).toEqual({});
    expect(validateSupplier({ ...base, email: "a@b.gn" })).toEqual({});
    expect(validateSupplier({ ...base, email: "pas-un-email" })).toEqual({
      email: "email.invalid",
    });
    expect(validateSupplier({ ...base, email: "a@b" })).toEqual({
      email: "email.invalid",
    });
  });
});

describe("toPayload", () => {
  it("nettoie le texte et envoie « rien » pour un champ vide (qui efface à la modification)", () => {
    expect(
      toPayload({
        nom: "  Grossiste Diallo ",
        contact: "   ",
        telephone: " 622 00 00 00 ",
        quartier: "",
        adresse: "Route du Niger",
        email: "",
      }),
    ).toEqual({
      nom: "Grossiste Diallo",
      contact: null,
      telephone: "+224622000000",
      quartier: null,
      adresse: "Route du Niger",
      email: null,
    });
  });
});

describe("valuesFromSupplier", () => {
  it("remplit le formulaire, un champ absent devient vide", () => {
    expect(valuesFromSupplier(supplier)).toEqual({
      nom: "Grossiste Diallo",
      contact: "Mamadou",
      telephone: "622 00 00 00",
      quartier: "",
      adresse: "",
      email: "diallo@exemple.gn",
    });
  });
});

describe("phoneDigits", () => {
  it("ne garde que les chiffres, quel que soit le format", () => {
    expect(phoneDigits("+224 622-00 00.00")).toBe("224622000000");
    expect(phoneDigits("abc")).toBe("");
  });
});
