import { describe, expect, it } from "vitest";
import { changedFields } from "./changes";

describe("changedFields", () => {
  it("ne garde que les champs modifiés", () => {
    expect(
      changedFields(
        { nom: "A", ville: "", largeur: 80 },
        { nom: "A", ville: "Conakry", largeur: 58 },
      ),
    ).toEqual({ ville: "Conakry", largeur: 58 });
  });

  it("une liste dans un autre ordre n'est pas un changement", () => {
    expect(changedFields({ moyens: ["A", "B"] }, { moyens: ["B", "A"] })).toEqual({});
    expect(changedFields({ moyens: ["A", "B"] }, { moyens: ["A"] })).toEqual({
      moyens: ["A"],
    });
  });
});
