import * as z from "zod";
import type { BoutiqueDb, OutboxOperation } from "./db";
import { SHOP_SETTINGS } from "./shop-settings-key";

/**
 * L'effet, sur la copie de l'appareil, d'un produit, d'une catégorie, d'une unité ou d'un client
 * créé ou modifié sans Internet : la vente, la recherche et le scan le voient tout de suite.
 * Chaque effet peut être appliqué deux fois sans rien changer de plus (il est rejoué après
 * une réception de données du serveur).
 */
type Effect = Pick<OutboxOperation, "type" | "entityId" | "payload"> & {
  occurredAt?: string;
};

const text = z.string().nullish();
const productFields = z.object({
  nom: z.string().optional(),
  unitId: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  supplierId: z.string().nullable().optional(),
  prixVente: z.number().nullish(),
  prixMin: z.number().nullish(),
  prixGros: z.number().nullish(),
  prixMinGros: z.number().nullish(),
  prixAchat: z.number().optional(),
  seuilAlerte: z.number().optional(),
  codeBarres: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  actif: z.boolean().optional(),
});

export const packagingLines = z.object({
  conditionnements: z.array(
    z.object({
      id: z.string().optional(),
      nouvelId: z.string().optional(),
      nom: z.string(),
      quantiteBase: z.number(),
      prixVente: z.number().nullish(),
      prixMin: z.number().nullish(),
      prixGros: z.number().nullish(),
      prixMinGros: z.number().nullish(),
      codeBarres: text,
    }),
  ),
});

const named = z.object({
  nom: z.string().optional(),
  actif: z.boolean().optional(),
  decimale: z.boolean().optional(),
});
const contact = z.object({ nom: z.string().optional(), telephone: text });

const ceiling = z.object({ plafondRemisePct: z.number() });

/** Le plafond de remise changé sur cet appareil vaut tout de suite à la caisse. */
async function updateShopSettings(db: BoutiqueDb, op: Effect): Promise<void> {
  const change = ceiling.safeParse(op.payload);
  const current = (await db.meta.get(SHOP_SETTINGS))?.value;
  if (!change.success || current === undefined) return;
  const settings = z.looseObject({}).parse(JSON.parse(current));
  await db.meta.put({
    key: SHOP_SETTINGS,
    value: JSON.stringify({ ...settings, ...change.data }),
  });
}

/** Sans les clés absentes : une modification ne remplace que ce qu'elle dit. */
function defined<T extends object>(
  value: T,
): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(
    Object.entries(value).filter(([, field]) => field !== undefined),
  ) as { [K in keyof T]?: Exclude<T[K], undefined> };
}

async function createProduct(db: BoutiqueDb, op: Effect): Promise<void> {
  const p = productFields.parse(op.payload);
  await db.products.put({
    id: op.entityId,
    nom: p.nom ?? "",
    unitId: p.unitId ?? "",
    categoryId: p.categoryId ?? null,
    supplierId: p.supplierId ?? null,
    prixVente: p.prixVente ?? null,
    prixMin: p.prixMin ?? null,
    prixGros: p.prixGros ?? null,
    prixMinGros: p.prixMinGros ?? null,
    ...(p.prixAchat === undefined ? {} : { prixAchat: p.prixAchat }),
    seuilAlerte: p.seuilAlerte ?? 0,
    codeBarres: p.codeBarres ?? null,
    imageUrl: p.imageUrl ?? null,
    actif: true,
    createdAt: op.occurredAt ?? new Date().toISOString(),
  });
  if ((await db.stock.get(op.entityId)) === undefined) {
    await db.stock.put({ productId: op.entityId, quantite: 0 });
  }
}

async function replacePackagings(db: BoutiqueDb, op: Effect): Promise<void> {
  const { conditionnements } = packagingLines.parse(op.payload);
  const kept = conditionnements.flatMap((line) => {
    const id = line.id ?? line.nouvelId;
    return id === undefined
      ? []
      : [
          {
            id,
            productId: op.entityId,
            nom: line.nom,
            quantiteBase: line.quantiteBase,
            prixVente: line.prixVente ?? null,
            prixMin: line.prixMin ?? null,
            prixGros: line.prixGros ?? null,
            prixMinGros: line.prixMinGros ?? null,
            codeBarres: line.codeBarres ?? null,
            actif: true,
          },
        ];
  });
  const ids = new Set(kept.map((row) => row.id));
  await db.packagings
    .where("productId")
    .equals(op.entityId)
    .filter((row) => !ids.has(row.id))
    .modify({ actif: false });
  await db.packagings.bulkPut(kept);
}

export async function applyCatalogEffect(db: BoutiqueDb, op: Effect): Promise<void> {
  switch (op.type) {
    case "product.create":
      return createProduct(db, op);
    case "product.update": {
      const changes = { ...productFields.parse(op.payload) };
      delete changes.unitId;
      await db.products.update(op.entityId, defined(changes));
      return;
    }
    case "product.packagings":
      return replacePackagings(db, op);
    case "category.create":
      await db.categories.put({
        id: op.entityId,
        nom: named.parse(op.payload).nom ?? "",
        actif: true,
      });
      return;
    case "category.update": {
      const { nom, actif } = named.parse(op.payload);
      await db.categories.update(op.entityId, defined({ nom, actif }));
      return;
    }
    case "unit.create": {
      const unit = named.parse(op.payload);
      await db.units.put({
        id: op.entityId,
        nom: unit.nom ?? "",
        decimale: unit.decimale ?? false,
        actif: true,
      });
      return;
    }
    case "customer.create": {
      const c = contact.parse(op.payload);
      await db.customers.put({
        id: op.entityId,
        nom: c.nom ?? "",
        telephone: c.telephone ?? null,
      });
      return;
    }
    case "customer.update": {
      const { nom, telephone } = contact.parse(op.payload);
      await db.customers.update(op.entityId, defined({ nom, telephone }));
      return;
    }
    case "boutique.update":
      return updateShopSettings(db, op);
    default:
      return;
  }
}
