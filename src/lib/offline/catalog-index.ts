import { stockState, type StockState } from "@/lib/domain/stock-state";
import { normalizeText } from "@/lib/text/normalize-name";
import type { LocalCategory, LocalPackaging, LocalProduct, LocalUnit } from "./db";

/** Un produit de la copie locale, avec ses conditionnements et son stock. */
export interface CatalogEntry {
  product: LocalProduct;
  packagings: LocalPackaging[];
  stock: number;
  state: StockState;
}

export type CatalogSortKey = "nom" | "prixVente" | "createdAt";

export interface CatalogQuery {
  /** Nom, début de nom ou code (du produit ou d'un conditionnement), sans accent ni casse. */
  search?: string;
  categoryId?: string;
  stockState?: StockState;
  sortBy?: CatalogSortKey;
  sortOrder?: "asc" | "desc";
  skip?: number;
  take?: number;
}

export interface CatalogPage {
  items: CatalogEntry[];
  total: number;
}

export interface BarcodeMatch {
  product: LocalProduct;
  /** Renseigné quand le code scanné est celui d'un conditionnement (carton…). */
  packaging: LocalPackaging | null;
}

export interface CatalogIndex {
  readonly size: number;
  query(query: CatalogQuery): CatalogPage;
  findByBarcode(code: string): BarcodeMatch | null;
  findById(id: string): CatalogEntry | null;
  unit(id: string): LocalUnit | null;
  category(id: string): LocalCategory | null;
  /** Les catégories qui ont au moins un produit actif, par ordre alphabétique. */
  categoriesInUse(): LocalCategory[];
}

interface Indexed extends CatalogEntry {
  /** Nom normalisé, pour le tri et le « commence par ». */
  name: string;
  /** Nom et codes normalisés, pour la recherche. */
  haystack: string;
}

function score(entry: Indexed, tokens: readonly string[]): number | null {
  if (!tokens.every((token) => entry.haystack.includes(token))) return null;
  // Un nom qui commence par la recherche passe avant un nom qui la contient seulement.
  return entry.name.startsWith(tokens.join(" ")) ? 0 : 1;
}

function compare(a: Indexed, b: Indexed, sortBy: CatalogSortKey, sign: 1 | -1): number {
  const byField =
    sortBy === "prixVente"
      ? (a.product.prixVente ?? 0) - (b.product.prixVente ?? 0)
      : sortBy === "createdAt"
        ? (a.product.createdAt ?? "").localeCompare(b.product.createdAt ?? "")
        : a.name.localeCompare(b.name, "fr");
  return byField !== 0 ? byField * sign : a.name.localeCompare(b.name, "fr");
}

/**
 * Prépare la recherche locale. Toute la boutique tient en mémoire (5 000
 * produits, quelques Mo) : une recherche est un simple filtre, bien en dessous
 * des 300 ms demandés, même hors ligne. Seuls les produits actifs sont copiés.
 */
export function buildCatalogIndex(data: {
  products: readonly LocalProduct[];
  packagings: readonly LocalPackaging[];
  stock: ReadonlyMap<string, number>;
  units: readonly LocalUnit[];
  categories: readonly LocalCategory[];
}): CatalogIndex {
  const packagingsOf = new Map<string, LocalPackaging[]>();
  for (const packaging of data.packagings) {
    if (!packaging.actif) continue;
    const list = packagingsOf.get(packaging.productId) ?? [];
    list.push(packaging);
    packagingsOf.set(packaging.productId, list);
  }

  const entries: Indexed[] = data.products
    .filter((product) => product.actif)
    .map((product) => {
      const packagings = (packagingsOf.get(product.id) ?? []).sort(
        (a, b) => a.quantiteBase - b.quantiteBase,
      );
      const stock = data.stock.get(product.id) ?? 0;
      const name = normalizeText(product.nom);
      const codes = [product.codeBarres, ...packagings.map((p) => p.codeBarres)]
        .filter((code): code is string => code !== null)
        .map((code) => code.toLowerCase());
      return {
        product,
        packagings,
        stock,
        state: stockState(stock, product.seuilAlerte),
        name,
        haystack: [name, ...codes].join(" "),
      };
    });

  const byId = new Map(entries.map((entry) => [entry.product.id, entry]));
  const byCode = new Map<string, BarcodeMatch>();
  for (const entry of entries) {
    if (entry.product.codeBarres !== null) {
      byCode.set(entry.product.codeBarres, {
        product: entry.product,
        packaging: null,
      });
    }
    for (const packaging of entry.packagings) {
      if (packaging.codeBarres !== null && !byCode.has(packaging.codeBarres)) {
        byCode.set(packaging.codeBarres, { product: entry.product, packaging });
      }
    }
  }
  const units = new Map(data.units.map((unit) => [unit.id, unit]));
  const categories = new Map(data.categories.map((c) => [c.id, c]));

  return {
    size: entries.length,

    query(query) {
      const tokens = normalizeText(query.search ?? "")
        .split(" ")
        .filter((token) => token !== "");
      const sortBy = query.sortBy ?? "nom";
      const sign = query.sortOrder === "desc" ? -1 : 1;

      const matches: { entry: Indexed; rank: number }[] = [];
      for (const entry of entries) {
        if (
          query.categoryId !== undefined &&
          entry.product.categoryId !== query.categoryId
        ) {
          continue;
        }
        if (query.stockState !== undefined && entry.state !== query.stockState) {
          continue;
        }
        const rank = tokens.length === 0 ? 0 : score(entry, tokens);
        if (rank !== null) matches.push({ entry, rank });
      }
      // Une recherche classe d'abord par pertinence ; sans recherche, par le tri demandé.
      matches.sort(
        (a, b) =>
          (tokens.length > 0 ? a.rank - b.rank : 0) ||
          compare(a.entry, b.entry, sortBy, sign),
      );
      const skip = query.skip ?? 0;
      const take = query.take ?? matches.length;
      return {
        items: matches.slice(skip, skip + take).map(({ entry }) => entry),
        total: matches.length,
      };
    },

    findByBarcode(code) {
      return byCode.get(code.trim()) ?? null;
    },

    findById(id) {
      return byId.get(id) ?? null;
    },

    unit: (id) => units.get(id) ?? null,
    category: (id) => categories.get(id) ?? null,
    categoriesInUse: () => {
      const used = new Set(entries.map((entry) => entry.product.categoryId));
      return [...categories.values()]
        .filter((category) => used.has(category.id))
        .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    },
  };
}
