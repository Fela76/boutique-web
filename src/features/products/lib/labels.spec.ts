import { describe, expect, it } from "vitest";
import { labelsUrl, MAX_COPIES, pagesFor, parseCopies } from "./labels";

describe("parseCopies", () => {
  it("accepte un entier de 1 à 240", () => {
    expect(parseCopies("1")).toBe(1);
    expect(parseCopies("24")).toBe(24);
    expect(parseCopies(" 240 ")).toBe(MAX_COPIES);
  });

  it("refuse 0, plus de 240, un décimal, un négatif et du texte", () => {
    for (const text of ["0", "241", "999", "2,5", "-3", "abc", "", "  "]) {
      expect(parseCopies(text)).toBeNull();
    }
  });
});

describe("pagesFor", () => {
  it("24 étiquettes par page A4, au moins une page", () => {
    expect(pagesFor(1)).toBe(1);
    expect(pagesFor(24)).toBe(1);
    expect(pagesFor(25)).toBe(2);
    expect(pagesFor(240)).toBe(10);
  });
});

describe("labelsUrl", () => {
  it("passe par le proxy du web avec le nombre d'étiquettes", () => {
    expect(labelsUrl({ productId: "p1", copies: 24 })).toBe(
      "/api/products/p1/labels?copies=24",
    );
  });

  it("ajoute le conditionnement quand on étiquette un carton", () => {
    expect(labelsUrl({ productId: "p1", copies: 6, packagingId: "k1" })).toBe(
      "/api/products/p1/labels?copies=6&packagingId=k1",
    );
  });
});
