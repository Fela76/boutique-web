import { describe, expect, it } from "vitest";
import {
  EMPTY_TARIFFS,
  grosAboveDetail,
  tariffPayload,
  validateTariffs,
  type TariffValues,
} from "./tariffs";

const values = (patch: Partial<TariffValues>): TariffValues => ({
  ...EMPTY_TARIFFS,
  ...patch,
});

describe("validateTariffs", () => {
  it("tout est facultatif : rien de saisi, rien à dire", () => {
    expect(validateTariffs(EMPTY_TARIFFS)).toEqual({});
  });

  it("accepte des montants entiers, espaces tolérés", () => {
    expect(
      validateTariffs(
        values({
          prixMin: "1 800",
          prixMinGros: "1700",
          prixVente: "2 000",
          prixGros: "1900",
        }),
      ),
    ).toEqual({});
  });

  it("refuse un montant décimal ou négatif, sur le bon champ", () => {
    expect(validateTariffs(values({ prixMinGros: "12,5", prixGros: "-3" }))).toEqual({
      prixMinGros: "montant",
      prixGros: "montant",
    });
  });

  it("un minimum ne dépasse jamais le prix conseillé du MÊME tarif", () => {
    expect(validateTariffs(values({ prixMin: "2500", prixVente: "2000" }))).toEqual({
      prixMin: "minimumTropHaut",
    });
    expect(validateTariffs(values({ prixMinGros: "1900", prixGros: "1800" }))).toEqual({
      prixMinGros: "minimumTropHaut",
    });
    // Un minimum gros au-dessus du conseillé détail n'est pas une erreur : ce sont deux tarifs.
    expect(validateTariffs(values({ prixMinGros: "1900", prixVente: "1800" }))).toEqual(
      {},
    );
    expect(validateTariffs(values({ prixMin: "2000", prixVente: "2000" }))).toEqual({});
  });
});

describe("grosAboveDetail", () => {
  it("signale un gros plus cher que le détail", () => {
    expect(grosAboveDetail(values({ prixVente: "2000", prixGros: "2500" }))).toBe(true);
    expect(grosAboveDetail(values({ prixMin: "1800", prixMinGros: "1900" }))).toBe(true);
  });

  it("rien à dire si le gros est moins cher, égal, ou s'il manque un prix", () => {
    expect(grosAboveDetail(values({ prixVente: "2000", prixGros: "1900" }))).toBe(false);
    expect(grosAboveDetail(values({ prixVente: "2000", prixGros: "2000" }))).toBe(false);
    expect(grosAboveDetail(values({ prixGros: "2500" }))).toBe(false);
  });
});

describe("tariffPayload", () => {
  it("convertit en nombres et laisse vide ce qui est vide", () => {
    expect(tariffPayload(values({ prixMin: "1 800", prixGros: "1900" }))).toEqual({
      prixMin: 1800,
      prixMinGros: null,
      prixVente: null,
      prixGros: 1900,
    });
  });
});
