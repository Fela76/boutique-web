import { buildCatalogIndex, type CatalogIndex } from "./catalog-index";
import { getDb, type BoutiqueDb } from "./db";

/** Même clé que `catalog-sync.ts` (répétée ici pour que les deux fichiers ne s'importent pas en rond). */
const SYNCED_AT_KEY = "catalog.syncedAt";

let cache: { db: BoutiqueDb; syncedAt: string; index: CatalogIndex } | null = null;

/** À appeler après une nouvelle copie du catalogue : l'index est reconstruit à la prochaine recherche. */
export function resetCatalogIndex(): void {
  cache = null;
}

/** Date de la dernière copie du catalogue, ou `null` si l'appareil n'en a jamais fait. */
export async function readCatalogSyncedAt(
  db: BoutiqueDb = getDb(),
): Promise<string | null> {
  return (await db.meta.get(SYNCED_AT_KEY))?.value ?? null;
}

/**
 * L'index de recherche du catalogue copié sur l'appareil, ou `null` s'il n'y a
 * pas encore de copie. Construit une fois, puis gardé en mémoire tant que la
 * copie ne change pas.
 */
export async function loadCatalogIndex(
  db: BoutiqueDb = getDb(),
): Promise<CatalogIndex | null> {
  const syncedAt = await readCatalogSyncedAt(db);
  if (syncedAt === null) return null;
  if (cache?.db === db && cache.syncedAt === syncedAt) return cache.index;

  const [products, packagings, stock, units, categories] = await Promise.all([
    db.products.toArray(),
    db.packagings.toArray(),
    db.stock.toArray(),
    db.units.toArray(),
    db.categories.toArray(),
  ]);
  const index = buildCatalogIndex({
    products,
    packagings,
    stock: new Map(stock.map((row) => [row.productId, row.quantite])),
    units,
    categories,
  });
  cache = { db, syncedAt, index };
  return index;
}
