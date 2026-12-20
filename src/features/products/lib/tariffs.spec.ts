import { describe, expect, it } from "vitest";
import {
  EMPTY_TARIFFS,
  grosAboveDetail,
  tariffPayload,
  validateTariffs,
  type TariffValues,
} from "./tariffs";

const values = (patch: Partial<TariffValues> = {}): TariffValues => ({
  ...EMPTY_TARIFFS,
  ...patch,
});

describe("validateTariffs", () => {
  it("accepte des minimums vides ou entiers", () => {
    expect(validateTariffs(values())).toEqual({});
    expect(validateTariffs(values({ prixMin: "1 800", prixMinGros: "1700" }))).toEqual(
      {},
    );
  });

  it("refuse un montant décimal ou négatif", () => {
    expect(validateTariffs(values({ prixMin: "12,5", prixMinGros: "-3" }))).toEqual({
      prixMin: "montant",
      prixMinGros: "montant",
    });
  });
});

describe("grosAboveDetail", () => {
  it("signale un minimum gros plus haut que le minimum détail", () => {
    expect(grosAboveDetail(values({ prixMin: "2000", prixMinGros: "2500" }))).toBe(true);
  });

  it("ne dit rien si le gros est plus bas, égal, ou si un des deux est vide", () => {
    expect(grosAboveDetail(values({ prixMin: "2000", prixMinGros: "1900" }))).toBe(false);
    expect(grosAboveDetail(values({ prixMin: "2000", prixMinGros: "2000" }))).toBe(false);
    expect(grosAboveDetail(values({ prixMinGros: "2500" }))).toBe(false);
  });
});

describe("tariffPayload", () => {
  it("convertit le texte en montants, `null` quand c'est vide", () => {
    expect(tariffPayload(values({ prixMin: "1 800" }))).toEqual({
      prixMin: 1800,
      prixMinGros: null,
    });
  });
});
