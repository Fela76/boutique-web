import { describe, expect, it } from "vitest";
import { categoryIdFor, MAX_SUGGESTIONS, searchSuggestions } from "./search";

const names = (text: string, existing = []) =>
  searchSuggestions(text, existing).map((s) => s.nom);

describe("searchSuggestions", () => {
  it("ne propose rien sous deux lettres", () => {
    expect(names("")).toEqual([]);
    expect(names("c")).toEqual([]);
    expect(names("  c ")).toEqual([]);
  });

  it("propose dès deux lettres, jusqu'à six noms", () => {
    const found = searchSuggestions("ch");
    expect(found.length).toBeGreaterThan(0);
    expect(found.length).toBeLessThanOrEqual(MAX_SUGGESTIONS);
  });

  it("« chargeur samsung » trouve « Chargeur Samsung 25 W » avec sa catégorie", () => {
    expect(searchSuggestions("char").length).toBeGreaterThan(0);
    expect(searchSuggestions("chargeur samsung")[0]).toMatchObject({
      nom: "Chargeur Samsung 25 W",
      categorie: "Accessoires téléphone",
      existing: false,
    });
  });

  it("ignore les accents et les majuscules", () => {
    expect(names("ECOUTEURS")).toContain("Écouteurs Bluetooth");
    expect(names("électricité")).toEqual(names("electricite"));
    expect(names("televison")).toEqual([]);
    expect(names("TELEVISION")[0]).toMatch(/^Télévision/);
  });

  it("trouve sur n'importe quel mot du nom", () => {
    expect(names("sams")).toContain("Chargeur Samsung 25 W");
    expect(names("bluetooth")).toEqual(
      expect.arrayContaining(["Écouteurs Bluetooth", "Enceinte Bluetooth"]),
    );
  });

  it("plusieurs mots : tous doivent se retrouver, dans n'importe quel ordre", () => {
    expect(names("usb cable")).toContain("Câble USB-C 1 m");
    expect(names("samsung chargeur")).toContain("Chargeur Samsung 25 W");
    expect(names("samsung zzzz")).toEqual([]);
  });

  it("met d'abord les noms qui commencent par la saisie", () => {
    const found = names("ampoule");
    expect(found[0]).toMatch(/^Ampoule/);
  });

  it("propose en premier les produits déjà créés, marqués comme existants", () => {
    const found = searchSuggestions("chargeur", [
      { nom: "Chargeur maison Fatou", categorie: "Divers" },
    ]);
    expect(found[0]).toEqual({
      nom: "Chargeur maison Fatou",
      categorie: "Divers",
      existing: true,
    });
    expect(found.slice(1).every((s) => !s.existing)).toBe(true);
  });

  it("ne répète pas un article du fichier déjà créé dans la boutique", () => {
    const found = searchSuggestions("chargeur samsung", [
      { nom: "chargeur samsung 25 w", categorie: null },
    ]);
    expect(
      found.filter((s) => s.nom.toLowerCase() === "chargeur samsung 25 w"),
    ).toHaveLength(1);
    expect(found[0]?.existing).toBe(true);
  });

  it("ne dépasse jamais six noms, même avec beaucoup de produits existants", () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      nom: `Chargeur ${i}`,
      categorie: null,
    }));
    expect(searchSuggestions("chargeur", many)).toHaveLength(MAX_SUGGESTIONS);
  });
});

describe("categoryIdFor", () => {
  const categories = [
    { id: "c1", nom: "Accessoires téléphone", actif: true },
    { id: "c2", nom: "Audio", actif: false },
  ];

  it("retrouve la catégorie sans tenir compte des accents ni de la casse", () => {
    expect(categoryIdFor("accessoires telephone", categories)).toBe("c1");
  });

  it("laisse vide une catégorie désactivée, absente ou inconnue (sans erreur)", () => {
    expect(categoryIdFor("Audio", categories)).toBeNull();
    expect(categoryIdFor("Informatique", categories)).toBeNull();
    expect(categoryIdFor(null, categories)).toBeNull();
    expect(categoryIdFor("Audio", [])).toBeNull();
  });
});
