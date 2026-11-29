import { describe, expect, it } from "vitest";
import { isBlank, parseAmount, parseQuantity } from "./amounts";

describe("parseAmount", () => {
  it("lit un montant entier, espaces (même insécables) tolérés", () => {
    expect(parseAmount("2500")).toBe(2500);
    expect(parseAmount("125 000")).toBe(125000);
    expect(parseAmount("125 000")).toBe(125000);
    expect(parseAmount("0")).toBe(0);
  });

  it("refuse le vide, un décimal, un négatif et du texte", () => {
    for (const text of ["", "  ", "12,5", "12.5", "-5", "abc", "12a"]) {
      expect(parseAmount(text)).toBeNull();
    }
  });
});

describe("parseQuantity", () => {
  it("lit un entier ou un décimal avec virgule ou point, 3 décimales au plus", () => {
    expect(parseQuantity("5")).toBe(5);
    expect(parseQuantity("2,5")).toBe(2.5);
    expect(parseQuantity("2.125")).toBe(2.125);
  });

  it("refuse 4 décimales, un négatif et du texte", () => {
    for (const text of ["", "1,2345", "-1", "x"]) {
      expect(parseQuantity(text)).toBeNull();
    }
  });
});

describe("isBlank", () => {
  it("reconnaît un champ vide", () => {
    expect(isBlank("")).toBe(true);
    expect(isBlank("   ")).toBe(true);
    expect(isBlank("0")).toBe(false);
  });
});
