import { describe, expect, it } from "vitest";
import type { Packaging, Product } from "../api/schemas";
import {
  rebasePrice,
  draftsFromPackagings,
  EMPTY_VALUES,
  newDraft,
  sellsBelowPurchase,
  toCreatePayload,
  toPackagingPayloads,
  toUpdatePayload,
  validatePackagings,
  validateProduct,
  valuesFromProduct,
  type ProductFormValues,
} from "./form-model";

const valid: ProductFormValues = {
  ...EMPTY_VALUES,
  nom: "Savon Lux 125 g",
  unitId: "u1",
  prixAchat: "1 800",
};

describe("validateProduct", () => {
  it("accepte un produit minimal : nom et unité", () => {
    expect(validateProduct({ ...EMPTY_VALUES, nom: "Eau", unitId: "u1" }, false)).toEqual(
      {},
    );
  });

  it("signale les champs obligatoires manquants", () => {
    expect(validateProduct(EMPTY_VALUES, false)).toEqual({
      nom: "nom",
      unitId: "unite",
    });
  });

  it("refuse un prix décimal ou négatif, mais pas un prix d'achat vide", () => {
    const errors = validateProduct({ ...valid, prixMin: "12,5", prixAchat: "-3" }, false);
    expect(errors).toEqual({ prixMin: "montant", prixAchat: "montant" });
    expect(validateProduct({ ...valid, prixAchat: "" }, false)).toEqual({});
  });

  it("RG-17 : un seuil décimal n'est permis que pour une unité décimale", () => {
    expect(validateProduct({ ...valid, seuilAlerte: "2,5" }, false)).toEqual({
      seuilAlerte: "seuilEntier",
    });
    expect(validateProduct({ ...valid, seuilAlerte: "2,5" }, true)).toEqual({});
    expect(validateProduct({ ...valid, seuilAlerte: "5" }, false)).toEqual({});
    expect(validateProduct({ ...valid, seuilAlerte: "abc" }, true)).toEqual({
      seuilAlerte: "seuil",
    });
  });

  it("contrôle le format de la date de péremption", () => {
    expect(validateProduct({ ...valid, datePeremption: "2027-03-31" }, false)).toEqual(
      {},
    );
    expect(validateProduct({ ...valid, datePeremption: "31/03/2027" }, false)).toEqual({
      datePeremption: "peremption",
    });
  });
});

describe("sellsBelowPurchase", () => {
  it("avertit quand la vente est sous l'achat, sans jamais bloquer", () => {
    expect(sellsBelowPurchase({ prix: "1000", prixAchat: "1800" })).toBe(true);
    expect(sellsBelowPurchase({ prix: "2500", prixAchat: "1800" })).toBe(false);
    expect(sellsBelowPurchase({ prix: "1000", prixAchat: "1000" })).toBe(false);
    expect(sellsBelowPurchase({ prix: "1000", prixAchat: "" })).toBe(false);
  });
});

describe("toCreatePayload / toUpdatePayload", () => {
  it("convertit le texte saisi en nombres et vide les champs facultatifs", () => {
    expect(toCreatePayload({ ...valid, seuilAlerte: "5", categoryId: "c1" })).toEqual({
      nom: "Savon Lux 125 g",
      unitId: "u1",
      categoryId: "c1",
      supplierId: null,
      prixMin: null,
      prixVente: null,
      prixGros: null,
      prixMinGros: null,
      prixAchat: 1800,
      seuilAlerte: 5,
      datePeremption: null,
      codeBarres: null,
      imageUrl: null,
    });
  });

  it("garde le fournisseur choisi, ou l'enlève avec null", () => {
    expect(toCreatePayload({ ...valid, supplierId: "s1" })).toMatchObject({
      supplierId: "s1",
    });
    expect(toUpdatePayload({ ...valid, supplierId: null })).toMatchObject({
      supplierId: null,
    });
  });

  it("garde le code-barres nettoyé, la date et la virgule décimale", () => {
    const payload = toCreatePayload({
      ...valid,
      seuilAlerte: "2,5",
      codeBarres: " 6001234567890 ",
      datePeremption: "2027-03-31",
    });
    expect(payload).toMatchObject({
      seuilAlerte: 2.5,
      codeBarres: "6001234567890",
      datePeremption: "2027-03-31",
    });
  });

  it("n'envoie pas de prix d'achat quand le champ est vide (le vendeur ne le voit jamais)", () => {
    expect(toCreatePayload({ ...valid, prixAchat: "" })).not.toHaveProperty("prixAchat");
  });

  it("à la modification, l'unité n'est pas envoyée : elle ne change plus", () => {
    expect(toUpdatePayload(valid)).not.toHaveProperty("unitId");
  });
});

describe("valuesFromProduct", () => {
  const product: Product = {
    id: "p1",
    nom: "Riz en vrac",
    unite: { id: "u-kg", nom: "kg", decimale: true },
    categorie: { id: "c1", nom: "Alimentation" },
    fournisseurId: null,
    prixVente: 12000,
    prixMin: null,
    prixGros: null,
    prixMinGros: null,
    prixAchat: 9000,
    coutRevient: 9500,
    seuilAlerte: 2.5,
    datePeremption: "2027-03-31",
    codeBarres: "600",
    codeInterne: false,
    actif: true,
    stock: 40,
    etatStock: "NORMAL",
    createdAt: "2026-01-01T00:00:00.000Z",
  };

  it("remplit le formulaire depuis un produit", () => {
    expect(valuesFromProduct(product)).toEqual({
      nom: "Riz en vrac",
      unitId: "u-kg",
      categoryId: "c1",
      supplierId: null,
      prixMin: "",
      prixMinGros: "",
      prixVente: "12000",
      prixGros: "",
      prixAchat: "9000",
      seuilAlerte: "2,5",
      datePeremption: "2027-03-31",
      codeBarres: "600",
      imageUrl: "",
    });
  });

  it("laisse les champs vides pour un seuil à 0, sans catégorie ni coût visible", () => {
    const hidden = structuredClone(product);
    delete hidden.prixAchat;
    const values = valuesFromProduct({
      ...hidden,
      seuilAlerte: 0,
      categorie: null,
      codeBarres: null,
    });
    expect(values).toMatchObject({
      seuilAlerte: "",
      categoryId: null,
      prixAchat: "",
      codeBarres: "",
    });
  });
});

describe("conditionnements", () => {
  const draft = (partial: Partial<ReturnType<typeof newDraft>>) =>
    newDraft({ nom: "Carton", quantiteBase: "24", ...partial });

  it("RG-21 : refuse 1, 0, un décimal et un texte comme nombre d'unités", () => {
    for (const quantiteBase of ["1", "0", "2,5", "abc", ""]) {
      const row = draft({ quantiteBase });
      expect(validatePackagings([row])[row.key]).toEqual({ quantite: true });
    }
  });

  it("accepte un carton de 24 avec ou sans prix de gros", () => {
    expect(
      validatePackagings([draft({}), draft({ nom: "Pack", quantiteBase: "6" })]),
    ).toEqual({});
  });

  it("signale un nom vide, un prix invalide et un nom en double (casse et accents ignorés)", () => {
    const empty = draft({ nom: " " });
    const badPrice = draft({ nom: "Pack", prixMin: "12,5" });
    const first = draft({ nom: "Boîte" });
    const second = draft({ nom: "BOITE" });
    const errors = validatePackagings([empty, badPrice, first, second]);
    expect(errors[empty.key]).toEqual({ nom: true });
    expect(errors[badPrice.key]).toEqual({ tarifs: { prixMin: "montant" } });
    expect(errors[first.key]).toBeUndefined();
    expect(errors[second.key]).toEqual({ doublon: true });
  });

  it("construit la requête PUT, en gardant l'identifiant d'un conditionnement existant", () => {
    const existing: Packaging = {
      id: "k1",
      nom: "Carton",
      quantiteBase: 24,
      prixVente: 58000,
      prixMin: null,
      prixGros: null,
      prixMinGros: null,
      prixParUnite: 2417,
      codeBarres: "600",
    };
    const drafts = [
      ...draftsFromPackagings([existing]),
      draft({ nom: "Pack", quantiteBase: "6" }),
    ];

    expect(toPackagingPayloads(drafts)).toEqual([
      {
        id: "k1",
        nom: "Carton",
        quantiteBase: 24,
        prixVente: 58000,
        prixMin: null,
        prixGros: null,
        prixMinGros: null,
        codeBarres: "600",
      },
      {
        nom: "Pack",
        quantiteBase: 6,
        prixVente: null,
        prixMin: null,
        prixGros: null,
        prixMinGros: null,
        codeBarres: null,
      },
    ]);
  });
});

describe("rebasePrice", () => {
  it("convertit le prix enregistré quand on passe de la pièce au carton, et retour", () => {
    expect(rebasePrice("1800", 1800, 1, 24)).toBe("43200");
    expect(rebasePrice("43200", 1800, 24, 1)).toBe("1800");
  });

  it("laisse tel quel un montant tapé par le commerçant, ou un produit nouveau", () => {
    expect(rebasePrice("40000", 1800, 1, 24)).toBe("40000");
    expect(rebasePrice("1800", undefined, 1, 24)).toBe("1800");
    expect(rebasePrice("", 1800, 1, 24)).toBe("");
  });
});
