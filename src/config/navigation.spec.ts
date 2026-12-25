import { describe, expect, it } from "vitest";
import { PERMISSION_KEYS, type PermissionKey } from "@/lib/auth/permissions";
import {
  isActive,
  MAIN_NAV,
  MORE_GROUPS,
  MORE_TILES,
  PENDING_HREFS,
  phoneTabs,
  visibleItems,
  type NavUser,
} from "./navigation";

/** Mêmes droits que `ROLE_PERMISSIONS` de l'API (permission-catalog.ts). */
const VENDEUR_PERMISSIONS: readonly PermissionKey[] = [
  "boutique.read",
  "units.read",
  "categories.read",
  "products.read",
  "sales.create",
  "sales.read-own",
  "customers.create",
  "reports.read-own",
  "sync.push",
];

const admin: NavUser = { role: "ADMIN", permissions: PERMISSION_KEYS };
const vendeur: NavUser = { role: "VENDEUR", permissions: VENDEUR_PERMISSIONS };

const labels = (items: readonly { label: string }[]): string[] =>
  items.map((item) => item.label);

describe("menu tablette et ordinateur", () => {
  it("administrateur : les 11 entrées du design v19, le stock avant les ventes", () => {
    expect(labels(visibleItems(admin, MAIN_NAV))).toEqual([
      "accueil",
      "vendre",
      "stock",
      "ventesDuJour",
      "produits",
      "clients",
      "achats",
      "depenses",
      "rapports",
      "synchro",
      "reglages",
    ]);
  });

  it("vendeur : Vendre, Mes ventes, Produits, Paramètres", () => {
    expect(labels(visibleItems(vendeur, MAIN_NAV))).toEqual([
      "vendre",
      "mesVentes",
      "produits",
      "reglages",
    ]);
  });
});

describe("barre du bas du téléphone", () => {
  it("administrateur : Accueil, Ventes du jour | Vendre, Plus", () => {
    const { left, right } = phoneTabs(admin);
    expect(labels(left)).toEqual(["accueil", "vendre"]);
    expect(labels(right)).toEqual(["ventesDuJour", "plus"]);
  });

  it("vendeur : Vendre, Mes ventes | Produits, Paramètres (deux de chaque côté du scan)", () => {
    const { left, right } = phoneTabs(vendeur);
    expect(labels(left)).toEqual(["vendre", "mesVentes"]);
    expect(labels(right)).toEqual(["produits", "reglages"]);
  });
});

describe("écran Plus", () => {
  it("propose les 16 modules de l'administrateur et aucun au vendeur sauf ses droits", () => {
    expect(visibleItems(admin, MORE_TILES)).toHaveLength(16);
    expect(labels(visibleItems(vendeur, MORE_TILES))).toEqual([
      "produits",
      "synchronisation",
      "reglages",
    ]);
  });
});

describe("écrans pas encore construits", () => {
  it("liste les liens sans écran, sans les écrans qui existent", () => {
    expect(PENDING_HREFS).not.toContain("/rapports");
    expect(PENDING_HREFS).not.toContain("/depenses");
    expect(PENDING_HREFS).not.toContain("/achats");
    expect(PENDING_HREFS).not.toContain("/fournisseurs");
    expect(PENDING_HREFS).not.toContain("/stock/inventaires");
    expect(PENDING_HREFS).not.toContain("/stock");
    expect(PENDING_HREFS).not.toContain("/stock/a-commander");
    expect(PENDING_HREFS).not.toContain("/stock/mouvements");
    expect(PENDING_HREFS).not.toContain("/produits");
    expect(PENDING_HREFS).not.toContain("/produits/categories");
    expect(PENDING_HREFS).not.toContain("/reglages");
    expect(new Set(PENDING_HREFS).size).toBe(PENDING_HREFS.length);
  });
});

describe("isActive", () => {
  it("active la page et ses sous-pages, sans confondre /vente et /ventes", () => {
    expect(isActive("/produits", "/produits")).toBe(true);
    expect(isActive("/produits/12", "/produits")).toBe(true);
    expect(isActive("/ventes", "/vente")).toBe(false);
    expect(isActive("/vente", "/ventes")).toBe(false);
  });
});

describe("listes de l'écran « Plus »", () => {
  it("chaque module est rangé dans une liste, une seule fois : aucun ne disparaît", () => {
    const grouped = MORE_GROUPS.flatMap((group) => group.labels);

    expect([...grouped].sort()).toEqual(MORE_TILES.map((tile) => tile.label).sort());
  });
});
