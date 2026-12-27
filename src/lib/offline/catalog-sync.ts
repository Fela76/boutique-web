import { prefetchProductImages } from "./image-prefetch";
import * as z from "zod";
import { api } from "@/lib/api/client";
import {
  getDb,
  type BoutiqueDb,
  type LocalCategory,
  type LocalPackaging,
  type LocalProduct,
  type LocalStock,
  type LocalUnit,
} from "./db";
import { resetCatalogIndex } from "./local-catalog";

/** Date de la dernière copie réussie du catalogue (ISO), dans la table `meta`. */
export const CATALOG_SYNCED_AT = "catalog.syncedAt";

const PAGE_SIZE = 500;
/** Garde-fou : 100 pages de 500, soit 50 000 produits, bien au-delà d'une boutique. */
const MAX_PAGES = 100;

const catalogItemSchema = z.object({
  id: z.string(),
  nom: z.string(),
  unitId: z.string(),
  categoryId: z.string().nullable(),
  supplierId: z.string().nullable(),
  prixVente: z.number().nullable(),
  prixMin: z.number().nullable().default(null),
  prixMinGros: z.number().nullable().default(null),
  // Absents pour un vendeur : on ne copie jamais ce que l'API ne lui a pas donné (SYN-04).
  prixAchat: z.number().optional(),
  coutRevient: z.number().optional(),
  seuilAlerte: z.number(),
  codeBarres: z.string().nullable(),
  imageUrl: z.string().nullable().optional(),
  createdAt: z.string().optional(),
  stock: z.number(),
  conditionnements: z.array(
    z.object({
      id: z.string(),
      nom: z.string(),
      quantiteBase: z.number(),
      prixVente: z.number().nullable(),
      prixMin: z.number().nullable().default(null),
      prixMinGros: z.number().nullable().default(null),
      codeBarres: z.string().nullable(),
    }),
  ),
});
type CatalogItem = z.infer<typeof catalogItemSchema>;

const unitSchema = z.object({
  id: z.string(),
  nom: z.string(),
  decimale: z.boolean(),
  actif: z.boolean(),
  /** Ordre d’affichage voulu par le profil de la boutique (ADR 0013) : gardé pour l’écran hors ligne. */
  ordre: z.number().optional(),
});

const categorySchema = z.object({
  id: z.string(),
  nom: z.string(),
  actif: z.boolean(),
});

/** Toutes les pages de `GET /products/catalog`, dans l'ordre. */
async function downloadCatalog(): Promise<CatalogItem[]> {
  const items: CatalogItem[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await api.getPage("/products/catalog", catalogItemSchema, {
      page,
      limit: PAGE_SIZE,
    });
    items.push(...result.items);
    if (result.meta.page >= result.meta.totalPages) break;
  }
  return items;
}

interface Rows {
  products: LocalProduct[];
  packagings: LocalPackaging[];
  stock: LocalStock[];
}

function toRows(items: readonly CatalogItem[]): Rows {
  const rows: Rows = { products: [], packagings: [], stock: [] };
  for (const item of items) {
    rows.products.push({
      id: item.id,
      nom: item.nom,
      categoryId: item.categoryId,
      unitId: item.unitId,
      supplierId: item.supplierId,
      prixVente: item.prixVente,
      prixMin: item.prixMin,
      prixMinGros: item.prixMinGros,
      ...(item.prixAchat !== undefined ? { prixAchat: item.prixAchat } : {}),
      ...(item.coutRevient !== undefined ? { coutRevient: item.coutRevient } : {}),
      seuilAlerte: item.seuilAlerte,
      codeBarres: item.codeBarres,
      imageUrl: item.imageUrl ?? null,
      createdAt: item.createdAt,
      actif: true,
    });
    rows.stock.push({ productId: item.id, quantite: item.stock });
    for (const packaging of item.conditionnements) {
      rows.packagings.push({
        id: packaging.id,
        productId: item.id,
        nom: packaging.nom,
        quantiteBase: packaging.quantiteBase,
        prixVente: packaging.prixVente,
        prixMin: packaging.prixMin,
        prixMinGros: packaging.prixMinGros,
        codeBarres: packaging.codeBarres,
        actif: true,
      });
    }
  }
  return rows;
}

/**
 * Copie le catalogue du serveur sur l'appareil (SYN-03) : produits actifs,
 * conditionnements, stock, unités et catégories. Tout est d'abord téléchargé,
 * puis écrit en une seule transaction : si le réseau lâche en route, l'ancienne
 * copie reste intacte. Remplace tout : la reprise par curseur (`/sync/pull`)
 * arrive à l'étape 5.
 */
export async function syncCatalog(
  db: BoutiqueDb = getDb(),
  now: () => Date = () => new Date(),
): Promise<{ products: number }> {
  const [units, categories, items] = await Promise.all([
    api.get("/units", z.array(unitSchema)),
    api.get("/categories", z.array(categorySchema)),
    downloadCatalog(),
  ]);
  const rows = toRows(items);
  const localUnits: LocalUnit[] = units;
  const localCategories: LocalCategory[] = categories;

  await db.transaction(
    "rw",
    [db.products, db.packagings, db.stock, db.units, db.categories, db.meta],
    async () => {
      await Promise.all([
        db.products.clear(),
        db.packagings.clear(),
        db.stock.clear(),
        db.units.clear(),
        db.categories.clear(),
      ]);
      await Promise.all([
        db.products.bulkPut(rows.products),
        db.packagings.bulkPut(rows.packagings),
        db.stock.bulkPut(rows.stock),
        db.units.bulkPut(localUnits),
        db.categories.bulkPut(localCategories),
      ]);
      await db.meta.put({ key: CATALOG_SYNCED_AT, value: now().toISOString() });
    },
  );
  resetCatalogIndex();
  prefetchProductImages(rows.products.map((p) => p.imageUrl));
  return { products: rows.products.length };
}
