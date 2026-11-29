import { describe, expect, it } from "vitest";
import { normalizeText } from "./normalize-name";

describe("normalizeText", () => {
  it("ignore la casse, les accents et les espaces en trop", () => {
    expect(normalizeText("  Boîte  ")).toBe("boite");
    expect(normalizeText("MÈTRE")).toBe(normalizeText("metre"));
    expect(normalizeText("fût   de  20 l")).toBe("fut de 20 l");
  });

  it("distingue deux textes différents", () => {
    expect(normalizeText("Boissons")).not.toBe(normalizeText("Boisson"));
  });
});
