import { describe, expect, it } from "vitest";
import { parseQuantityInput, sanitizeQuantityInput, valueAtCost } from "./quantity-input";

describe("sanitizeQuantityInput", () => {
  it("une unité entière ne garde que les chiffres", () => {
    expect(sanitizeQuantityInput("2,5", false)).toBe("25");
    expect(sanitizeQuantityInput("a1b2", false)).toBe("12");
  });

  it("une unité décimale accepte la virgule ou le point, trois décimales au plus", () => {
    expect(sanitizeQuantityInput("2.5", true)).toBe("2,5");
    expect(sanitizeQuantityInput("2,5", true)).toBe("2,5");
    expect(sanitizeQuantityInput("1,23456", true)).toBe("1,234");
  });

  it("une seule virgule, et un zéro devant si on commence par elle", () => {
    expect(sanitizeQuantityInput("1,2,3", true)).toBe("1,23");
    expect(sanitizeQuantityInput(",5", true)).toBe("0,5");
  });

  it("rejette les lettres et le signe moins", () => {
    expect(sanitizeQuantityInput("-3abc", true)).toBe("3");
  });
});

describe("parseQuantityInput", () => {
  it("lit les entiers et les décimales", () => {
    expect(parseQuantityInput("3")).toBe(3);
    expect(parseQuantityInput("2,5")).toBe(2.5);
    expect(parseQuantityInput(" 0,125 ")).toBe(0.125);
  });

  it("vide ou incomplet : null", () => {
    expect(parseQuantityInput("")).toBeNull();
    expect(parseQuantityInput("abc")).toBeNull();
    expect(parseQuantityInput("1,2345")).toBeNull();
    expect(parseQuantityInput("-1")).toBeNull();
  });
});

describe("valueAtCost", () => {
  it("quantité × coût, arrondi au franc", () => {
    expect(valueAtCost(3, 1800)).toBe(5400);
    expect(valueAtCost(2.5, 8333)).toBe(20833);
    expect(valueAtCost(0, 1000)).toBe(0);
  });
});
