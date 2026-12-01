import { describe, expect, it } from "vitest";
import { buildCatalogIndex } from "./catalog-index";
import type { LocalPackaging, LocalProduct } from "./db";

function product(
  partial: Partial<LocalProduct> & { id: string; nom: string },
): LocalProduct {
  return {
    categoryId: null,
    unitId: "u-piece",
    supplierId: null,
    prixVente: 1000,
    seuilAlerte: 5,
    codeBarres: null,
    actif: true,
    ...partial,
  };
}

function packaging(
  partial: Partial<LocalPackaging> & { id: string; productId: string },
): LocalPackaging {
  return {
    nom: "Carton",
    quantiteBase: 24,
    prixVente: null,
    codeBarres: null,
    actif: true,
    ...partial,
  };
}

const products = [
  product({
    id: "p1",
    nom: "Savon Lux 125 g",
    prixVente: 2500,
    categoryId: "c-hyg",
    codeBarres: "6001234567890",
  }),
  product({
    id: "p2",
    nom: "Eau minérale 1,5 l",
    prixVente: 4000,
    categoryId: "c-boi",
    codeBarres: "6000000000002",
  }),
  product({ id: "p3", nom: "Lait Gloria", prixVente: 3000, categoryId: "c-boi" }),
  product({ id: "p4", nom: "Pâte dentifrice", prixVente: 1500, categoryId: "c-hyg" }),
  product({ id: "p5", nom: "Ancien article", actif: false }),
];
const packagings = [
  packaging({
    id: "k1",
    productId: "p2",
    nom: "Carton",
    quantiteBase: 6,
    codeBarres: "6009999999990",
  }),
  packaging({
    id: "k2",
    productId: "p2",
    nom: "Palette",
    quantiteBase: 60,
    codeBarres: "6009999999991",
  }),
  packaging({
    id: "k3",
    productId: "p2",
    nom: "Ancien",
    quantiteBase: 12,
    codeBarres: "6009999999992",
    actif: false,
  }),
];
const stock = new Map([
  ["p1", 34],
  ["p2", 3],
  ["p3", 0],
]);
const units = [{ id: "u-piece", nom: "pièce", decimale: false, actif: true }];
const categories = [
  { id: "c-hyg", nom: "Hygiène", actif: true },
  { id: "c-boi", nom: "Boissons", actif: true },
];

const index = buildCatalogIndex({ products, packagings, stock, units, categories });
const names = (query: Parameters<typeof index.query>[0]) =>
  index.query(query).items.map((entry) => entry.product.nom);

describe("recherche locale", () => {
  it("ne garde que les produits actifs", () => {
    expect(index.size).toBe(4);
    expect(names({})).not.toContain("Ancien article");
  });

  it("trouve par le milieu du nom, sans tenir compte des accents ni de la casse", () => {
    expect(names({ search: "MINERALE" })).toEqual(["Eau minérale 1,5 l"]);
    expect(names({ search: "pate" })).toEqual(["Pâte dentifrice"]);
    expect(names({ search: "lux" })).toEqual(["Savon Lux 125 g"]);
  });

  it("plusieurs mots : tous doivent être présents, dans n'importe quel ordre", () => {
    expect(names({ search: "125 savon" })).toEqual(["Savon Lux 125 g"]);
    expect(names({ search: "savon eau" })).toEqual([]);
  });

  it("trouve par le code-barres du produit, entier ou partiel", () => {
    expect(names({ search: "6001234567890" })).toEqual(["Savon Lux 125 g"]);
    expect(names({ search: "1234567" })).toEqual(["Savon Lux 125 g"]);
  });

  it("trouve le produit d'un conditionnement par le code de son carton", () => {
    expect(names({ search: "6009999999990" })).toEqual(["Eau minérale 1,5 l"]);
  });

  it("ne trouve pas un conditionnement désactivé", () => {
    expect(names({ search: "6009999999992" })).toEqual([]);
  });

  it("un nom qui commence par la recherche passe avant un nom qui la contient", () => {
    const local = buildCatalogIndex({
      products: [
        product({ id: "a", nom: "Grand sac de riz" }),
        product({ id: "b", nom: "Riz parfumé" }),
      ],
      packagings: [],
      stock: new Map(),
      units,
      categories,
    });

    expect(local.query({ search: "riz" }).items.map((e) => e.product.nom)).toEqual([
      "Riz parfumé",
      "Grand sac de riz",
    ]);
  });

  it("une recherche vide ou faite d'espaces renvoie tout le catalogue", () => {
    expect(index.query({ search: "   " }).total).toBe(4);
    expect(index.query({}).total).toBe(4);
  });

  it("aucun résultat : liste vide, total 0", () => {
    expect(index.query({ search: "zzzz" })).toEqual({ items: [], total: 0 });
  });
});

describe("filtres, tri et pages", () => {
  it("filtre par catégorie", () => {
    expect(names({ categoryId: "c-boi" })).toEqual(["Eau minérale 1,5 l", "Lait Gloria"]);
  });

  it("filtre par état du stock, calculé comme l'API (seuil 5)", () => {
    expect(names({ stockState: "NORMAL" })).toEqual(["Savon Lux 125 g"]);
    expect(names({ stockState: "FAIBLE" })).toEqual(["Eau minérale 1,5 l"]);
    // Un produit sans ligne de stock compte comme épuisé.
    expect(names({ stockState: "EPUISE" })).toEqual(["Lait Gloria", "Pâte dentifrice"]);
  });

  it("combine recherche et filtres", () => {
    expect(names({ search: "a", categoryId: "c-hyg" })).toEqual([
      "Pâte dentifrice",
      "Savon Lux 125 g",
    ]);
  });

  it("trie par nom (A → Z par défaut) ou par prix, dans les deux sens", () => {
    expect(names({})).toEqual([
      "Eau minérale 1,5 l",
      "Lait Gloria",
      "Pâte dentifrice",
      "Savon Lux 125 g",
    ]);
    expect(names({ sortOrder: "desc" })[0]).toBe("Savon Lux 125 g");
    expect(names({ sortBy: "prixVente", sortOrder: "asc" })).toEqual([
      "Pâte dentifrice",
      "Savon Lux 125 g",
      "Lait Gloria",
      "Eau minérale 1,5 l",
    ]);
    expect(names({ sortBy: "prixVente", sortOrder: "desc" })[0]).toBe(
      "Eau minérale 1,5 l",
    );
  });

  it("découpe en pages et garde le total", () => {
    const second = index.query({ skip: 2, take: 2 });

    expect(second.total).toBe(4);
    expect(second.items.map((e) => e.product.nom)).toEqual([
      "Pâte dentifrice",
      "Savon Lux 125 g",
    ]);
    expect(index.query({ skip: 10, take: 2 }).items).toEqual([]);
  });

  it("donne le stock, l'état et les conditionnements actifs, du plus petit au plus grand", () => {
    const [eau] = index.query({ search: "eau" }).items;

    expect(eau).toMatchObject({ stock: 3, state: "FAIBLE" });
    expect(eau?.packagings.map((p) => p.nom)).toEqual(["Carton", "Palette"]);
  });
});

describe("lecture d'un code-barres", () => {
  it("trouve le produit par son code", () => {
    const match = index.findByBarcode("6001234567890");

    expect(match?.product.nom).toBe("Savon Lux 125 g");
    expect(match?.packaging).toBeNull();
  });

  it("trouve le produit ET le conditionnement quand on scanne un carton", () => {
    const match = index.findByBarcode("6009999999990");

    expect(match?.product.nom).toBe("Eau minérale 1,5 l");
    expect(match?.packaging).toMatchObject({ nom: "Carton", quantiteBase: 6 });
  });

  it("ignore les espaces autour du code", () => {
    expect(index.findByBarcode(" 6001234567890\n")?.product.id).toBe("p1");
  });

  it("code inconnu, conditionnement désactivé ou produit désactivé : rien", () => {
    expect(index.findByBarcode("0000000")).toBeNull();
    expect(index.findByBarcode("6009999999992")).toBeNull();
  });

  it("retrouve un produit par son identifiant, avec son unité et sa catégorie", () => {
    expect(index.findById("p3")?.product.nom).toBe("Lait Gloria");
    expect(index.findById("inconnu")).toBeNull();
    expect(index.unit("u-piece")?.nom).toBe("pièce");
    expect(index.category("c-hyg")?.nom).toBe("Hygiène");
    expect(index.category("zzz")).toBeNull();
  });
});

describe("rapidité : 5 000 produits (SYN-03, PRD-05)", () => {
  const many = Array.from({ length: 5000 }, (_, n) =>
    product({
      id: `p${n}`,
      nom: `Produit numéro ${n} de la gamme ${n % 40}`,
      codeBarres: `6000${String(n).padStart(9, "0")}`,
      categoryId: `c${n % 12}`,
    }),
  );
  const big = buildCatalogIndex({
    products: many,
    packagings: many.slice(0, 1500).map((p, n) =>
      packaging({
        id: `k${n}`,
        productId: p.id,
        codeBarres: `7000${String(n).padStart(9, "0")}`,
      }),
    ),
    stock: new Map(many.map((p, n) => [p.id, n % 50])),
    units,
    categories,
  });

  function slowest(run: () => unknown, times = 30): number {
    let worst = 0;
    for (let i = 0; i < times; i += 1) {
      const start = performance.now();
      run();
      worst = Math.max(worst, performance.now() - start);
    }
    return worst;
  }

  it("une recherche par nom prend bien moins de 300 ms", () => {
    expect(big.size).toBe(5000);
    expect(big.query({ search: "numero 4999 gamme" }).total).toBeGreaterThanOrEqual(1);
    expect(
      slowest(() => big.query({ search: "produit gamme 17", take: 50 })),
    ).toBeLessThan(300);
  });

  it("une recherche par code, un tri et un filtre aussi", () => {
    expect(slowest(() => big.query({ search: "600000004999" }))).toBeLessThan(300);
    expect(
      slowest(() =>
        big.query({ stockState: "FAIBLE", sortBy: "prixVente", sortOrder: "desc" }),
      ),
    ).toBeLessThan(300);
  });

  it("retrouver un code scanné est instantané, produit ou carton", () => {
    expect(big.findByBarcode("7000000000010")?.packaging).not.toBeNull();
    expect(big.findByBarcode("6000000004999")?.product.id).toBe("p4999");
    expect(slowest(() => big.findByBarcode("7000000001499"), 200)).toBeLessThan(5);
  });
});
