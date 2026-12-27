import { describe, expect, it } from "vitest";
import { cleanValue, verdictOf } from "@/lib/validation";
import { normalizeText } from "@/lib/text/normalize-name";
import { ELECTRONIQUE_CATEGORIES, ELECTRONIQUE_SUGGESTIONS } from "./electronique";

describe("suggestions du profil électronique", () => {
  it("compte environ 150 à 250 articles", () => {
    expect(ELECTRONIQUE_SUGGESTIONS.length).toBeGreaterThanOrEqual(150);
    expect(ELECTRONIQUE_SUGGESTIONS.length).toBeLessThanOrEqual(250);
  });

  it("les 15 catégories du profil sont celles de l'API, dans l'ordre", () => {
    expect([...ELECTRONIQUE_CATEGORIES]).toEqual([
      "Téléphones",
      "Accessoires téléphone",
      "Audio",
      "Informatique",
      "TV et vidéo",
      "Électroménager cuisine",
      "Électroménager maison",
      "Éclairage",
      "Énergie et solaire",
      "Électricité et câblage",
      "Beauté et soins",
      "Montres et gadgets",
      "Jeux et consoles",
      "Pièces de rechange",
      "Divers",
    ]);
  });

  it("chaque catégorie du profil a au moins 8 suggestions", () => {
    for (const category of ELECTRONIQUE_CATEGORIES) {
      const count = ELECTRONIQUE_SUGGESTIONS.filter(
        (s) => s.categorie === category,
      ).length;
      expect(count, category).toBeGreaterThanOrEqual(8);
    }
  });

  it("toutes les catégories citées existent dans le profil", () => {
    const known = new Set<string>(ELECTRONIQUE_CATEGORIES);
    for (const suggestion of ELECTRONIQUE_SUGGESTIONS) {
      expect(known.has(suggestion.categorie), suggestion.nom).toBe(true);
    }
  });

  it("aucun doublon, sans tenir compte des accents ni de la casse", () => {
    const keys = ELECTRONIQUE_SUGGESTIONS.map((s) => normalizeText(s.nom));
    const doubles = keys.filter((key, index) => keys.indexOf(key) !== index);
    expect(doubles).toEqual([]);
  });

  it("chaque nom respecte la règle « nom commercial » et reste tel quel une fois nettoyé", () => {
    for (const { nom } of ELECTRONIQUE_SUGGESTIONS) {
      expect(verdictOf({ type: "commercial" }, nom), nom).toBeNull();
      expect(cleanValue({ type: "commercial" }, nom), nom).toBe(nom);
    }
  });

  it("couvre les exemples du client (marques et articles courants)", () => {
    const names = ELECTRONIQUE_SUGGESTIONS.map((s) => s.nom);
    for (const wanted of [
      "Chargeur Samsung 25 W",
      "Câble USB-C 1 m",
      "Verre trempé iPhone 13",
      "Écouteurs Bluetooth",
      "Enceinte Bluetooth",
      "Power bank 20 000 mAh",
      "Stabilisateur 1 000 VA",
      "Lampe rechargeable LED",
      "Ampoule LED 9 W",
      "Multiprise 4 prises",
      "Fer à repasser",
      "Ventilateur sur pied",
      "Blender 1,5 L",
      "Bouilloire électrique",
      "Démodulateur",
      "Câble HDMI 1,5 m",
      "Clé USB 32 Go",
      "Souris sans fil",
      "Tondeuse",
      "Montre connectée",
    ]) {
      expect(names, wanted).toContain(wanted);
    }
    const text = names.join(" ");
    for (const brand of ["Samsung", "iPhone", "Tecno", "Itel", "Infinix", "Oraimo"]) {
      expect(text).toContain(brand);
    }
  });
});
