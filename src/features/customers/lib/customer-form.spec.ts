import { describe, expect, it } from "vitest";
import {
  EMPTY_VALUES,
  toPayload,
  validateCustomer,
  valuesFromCustomer,
} from "./customer-form";

describe("customer-form", () => {
  it("le nom (2 lettres au moins) est le seul champ obligatoire", () => {
    expect(validateCustomer(EMPTY_VALUES)).toEqual({ nom: "nom" });
    expect(validateCustomer({ ...EMPTY_VALUES, nom: " A " })).toEqual({ nom: "nom" });
    expect(validateCustomer({ ...EMPTY_VALUES, nom: "Mariam" })).toEqual({});
  });

  it("les champs vides partent en null, les textes sont nettoyés", () => {
    expect(
      toPayload({
        ...EMPTY_VALUES,
        nom: " Mariam ",
        telephone: " 622 11 22 33 ",
        quartier: " ",
      }),
    ).toEqual({
      nom: "Mariam",
      telephone: "622 11 22 33",
      quartier: null,
      adresse: null,
      observations: null,
    });
  });

  it("une fiche existante remplit le formulaire, null devient vide", () => {
    expect(
      valuesFromCustomer({
        id: "c1",
        nom: "Mariam",
        telephone: null,
        quartier: "Madina",
        adresse: null,
        observations: "Paie le vendredi",
        actif: true,
        dette: 0,
        ventes: 0,
        createdAt: "",
      }),
    ).toEqual({
      nom: "Mariam",
      telephone: "",
      quartier: "Madina",
      adresse: "",
      observations: "Paie le vendredi",
    });
  });
});
