import { describe, expect, it } from "vitest";
import { inUnitOrder } from "./unit-order";

const names = (units: readonly { nom: string }[]) => units.map((unit) => unit.nom);

describe("inUnitOrder", () => {
  it("range selon l'ordre du profil", () => {
    const units = [
      { nom: "carton", ordre: 6 },
      { nom: "pièce", ordre: 1 },
      { nom: "paire", ordre: 2 },
    ];
    expect(names(inUnitOrder(units))).toEqual(["pièce", "paire", "carton"]);
  });

  it("sans aucun ordre, garde exactement l'ordre reçu (profil général)", () => {
    const units = [{ nom: "sac", ordre: 0 }, { nom: "bidon" }, { nom: "kg", ordre: 0 }];
    expect(names(inUnitOrder(units))).toEqual(["sac", "bidon", "kg"]);
  });

  it("met après les autres une unité sans ordre, dans son ordre d'arrivée", () => {
    const units = [
      { nom: "bobine", ordre: 0 },
      { nom: "pièce", ordre: 1 },
      { nom: "cable", ordre: 0 },
      { nom: "paire", ordre: 2 },
    ];
    expect(names(inUnitOrder(units))).toEqual(["pièce", "paire", "bobine", "cable"]);
  });

  it("ne modifie pas la liste d'origine", () => {
    const units = [
      { nom: "b", ordre: 2 },
      { nom: "a", ordre: 1 },
    ];
    inUnitOrder(units);
    expect(names(units)).toEqual(["b", "a"]);
  });
});
