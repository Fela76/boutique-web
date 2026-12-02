import { describe, expect, it } from "vitest";
import { describeInPackagings } from "./stock-display";

const carton = { nom: "Carton", quantiteBase: 24 };
const pack = { nom: "Pack", quantiteBase: 6 };

describe("describeInPackagings", () => {
  it("le plus grand conditionnement qui tient, puis le reste", () => {
    expect(describeInPackagings(34, "pièce", [pack, carton])).toBe(
      "1 carton + 10 pièces",
    );
    expect(describeInPackagings(50, "pièce", [pack, carton])).toBe(
      "2 cartons + 2 pièces",
    );
  });

  it("un stock rond n'a pas de reste", () => {
    expect(describeInPackagings(48, "pièce", [carton])).toBe("2 cartons");
  });

  it("un stock trop petit pour remplir un conditionnement : rien à dire", () => {
    expect(describeInPackagings(5, "pièce", [carton])).toBeNull();
  });

  it("sans conditionnement : rien à dire", () => {
    expect(describeInPackagings(34, "pièce", [])).toBeNull();
  });

  it("le reste décimal garde la virgule française", () => {
    expect(describeInPackagings(25.5, "kg", [{ nom: "Sac", quantiteBase: 25 }])).toBe(
      "1 sac + 0,5 kg",
    );
  });
});
