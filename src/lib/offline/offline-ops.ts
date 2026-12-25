import type { BoutiqueDb } from "./db";
import { resetCatalogIndex } from "./local-catalog";
import { enqueue } from "./outbox";
import { SYNC_CURSOR } from "./sync-engine";

/** Qui fait l'opération, sur quel appareil : ce que le serveur recevra avec elle. */
export interface Actor {
  userId: string;
  deviceId: string | null;
}

const device = (actor: Actor): string => actor.deviceId ?? "navigateur";
const round3 = (value: number): number => Math.round(value * 1000) / 1000;

export type LocalCancelOutcome = "cancelled" | "unknown" | "alreadyCancelled";

/**
 * L'admin annule une vente présente sur cet appareil, sans réseau (SYN-11) : la vente est marquée
 * annulée, le stock local est remis, et l'annulation part au retour d'Internet, après la vente
 * si celle-ci n'est pas encore partie (l'ordre de la file est conservé).
 */
export async function cancelSaleLocally(
  db: BoutiqueDb,
  input: { saleId: string; motif: string; actor: Actor; now?: Date },
): Promise<LocalCancelOutcome> {
  const now = input.now ?? new Date();
  const outcome = await db.transaction(
    "rw",
    [db.sales, db.stock, db.outbox],
    async () => {
      const sale = await db.sales.get(input.saleId);
      if (sale === undefined) return "unknown" as const;
      if (sale.annulee !== undefined) return "alreadyCancelled" as const;
      await db.sales.update(input.saleId, {
        annulee: { motif: input.motif, le: now.toISOString() },
      });
      for (const line of sale.lignes) {
        const row = await db.stock.get(line.productId);
        await db.stock.put({
          productId: line.productId,
          quantite: round3((row?.quantite ?? 0) + line.quantite),
        });
      }
      await enqueue(db, {
        type: "sale.cancel",
        entityId: input.saleId,
        userId: input.actor.userId,
        deviceId: device(input.actor),
        occurredAt: now.toISOString(),
        payload: { motif: input.motif },
      });
      return "cancelled" as const;
    },
  );
  resetCatalogIndex();
  return outcome;
}

/**
 * Un remboursement de dette fait sans réseau (SYN-12) : il est toujours accepté ; l'identifiant est
 * créé ici, donc l'envoyer deux fois ne le compte qu'une fois. S'il rend la dette négative, le
 * serveur le marque « à vérifier ».
 */
export async function queueCustomerPayment(
  db: BoutiqueDb,
  input: {
    customerId: string;
    montant: number;
    moyen: "ESPECES" | "ORANGE_MONEY" | "MTN_MOMO";
    id?: string;
    actor: Actor;
    now?: Date;
  },
): Promise<string> {
  const now = input.now ?? new Date();
  const id = input.id ?? crypto.randomUUID();
  await enqueue(db, {
    type: "customer.payment",
    entityId: input.customerId,
    userId: input.actor.userId,
    deviceId: device(input.actor),
    occurredAt: now.toISOString(),
    payload: {
      id,
      montant: input.montant,
      moyen: input.moyen,
      occurredAt: now.toISOString(),
    },
  });
  return id;
}

/**
 * Une correction de stock faite sans réseau (SYN-15) : le stock local prend la quantité comptée, la
 * correction part au retour d'Internet. C'est un mouvement : elle s'ajoute sans conflit.
 */
export async function queueStockCorrection(
  db: BoutiqueDb,
  input: {
    productId: string;
    quantiteComptee: number;
    motif: string;
    precision?: string;
    actor: Actor;
    now?: Date;
  },
): Promise<{ ecart: number }> {
  const now = input.now ?? new Date();
  const ecart = await db.transaction("rw", [db.stock, db.outbox], async () => {
    const row = await db.stock.get(input.productId);
    const before = row?.quantite ?? 0;
    await db.stock.put({ productId: input.productId, quantite: input.quantiteComptee });
    await enqueue(db, {
      type: "stock.correction",
      entityId: input.productId,
      userId: input.actor.userId,
      deviceId: device(input.actor),
      occurredAt: now.toISOString(),
      payload: {
        productId: input.productId,
        quantiteComptee: input.quantiteComptee,
        motif: input.motif,
        ...(input.precision !== undefined ? { precision: input.precision } : {}),
      },
    });
    return round3(input.quantiteComptee - before);
  });
  resetCatalogIndex();
  return { ecart };
}

/**
 * Abandonne une opération que le serveur a refusée (sinon elle bloque la déconnexion pour toujours).
 * La copie locale est remise d'aplomb : la vente est marquée annulée, le client inconnu du serveur est
 * retiré, et le prochain envoi recopie tout le stock depuis le serveur.
 */
export async function discardRejected(
  db: BoutiqueDb,
  input: { opId: string; motif: string; now?: Date },
): Promise<boolean> {
  const now = input.now ?? new Date();
  const discarded = await db.transaction(
    "rw",
    [
      db.outbox,
      db.sales,
      db.customers,
      db.products,
      db.packagings,
      db.stock,
      db.units,
      db.categories,
      db.meta,
    ],
    async () => {
      const op = await db.outbox.where("opId").equals(input.opId).first();
      if (op?.seq === undefined || op.status !== "rejected") return false;
      await db.outbox.delete(op.seq);
      if (op.type === "sale.create") {
        await db.sales.update(op.entityId, {
          annulee: { motif: input.motif, le: now.toISOString() },
        });
      }
      if (op.type === "customer.create") await db.customers.delete(op.entityId);
      if (op.type === "category.create") await db.categories.delete(op.entityId);
      if (op.type === "unit.create") await db.units.delete(op.entityId);
      if (op.type === "product.create" || op.type === "product.quick-create") {
        await db.products.delete(op.entityId);
        await db.stock.delete(op.entityId);
        await db.packagings.where("productId").equals(op.entityId).delete();
      }
      await db.meta.delete(SYNC_CURSOR);
      return true;
    },
  );
  if (discarded) resetCatalogIndex();
  return discarded;
}
