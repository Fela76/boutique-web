import { describe, expect, it } from "vitest";
import { checkCode } from "./checks";
import { guardValue } from "./guard";
import { MessageCode } from "./rules";
import * as field from "./zod";

describe("code reçu par e-mail", () => {
  it("accepte exactement six chiffres, espaces retirés", () => {
    expect(field.code().safeParse("048213").success).toBe(true);
    expect(field.code().parse("048 213")).toBe("048213");
  });

  it.each(["12345", "1234567", "12ab56", ""])("refuse « %s »", (value) => {
    const result = field.code().safeParse(value);
    expect(result.success).toBe(false);
    expect(checkCode(value)).toBe(MessageCode.codeInvalid);
  });

  it("le champ garde seulement six chiffres, même collé", () => {
    expect(guardValue("code", "48-2 13 99")).toBe("482139");
  });
});

describe("identifiant ou e-mail de « mot de passe oublié »", () => {
  it("met l'e-mail en minuscules et le téléphone sous sa forme enregistrée", () => {
    expect(field.recoveryLookup().parse(" Patron@Exemple.COM ")).toBe(
      "patron@exemple.com",
    );
    expect(field.recoveryLookup().parse("622 00 01 11")).toBe("622000111");
  });

  it("refuse trop court ou trop long", () => {
    expect(field.recoveryLookup().safeParse("ab").success).toBe(false);
    expect(field.recoveryLookup().safeParse("a".repeat(121)).success).toBe(false);
  });
});
