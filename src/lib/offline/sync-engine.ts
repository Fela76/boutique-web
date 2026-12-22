import { prefetchProductImages } from "./image-prefetch";
import { noteServerReceiptCounter } from "./receipt-counter";
import * as z from "zod";
import { api } from "@/lib/api/client";
import { isOfflineError } from "@/lib/api/errors";
import { applyCatalogEffect } from "./catalog-effects";
import { getDb, type BoutiqueDb, type OutboxOperation } from "./db";
import { resetCatalogIndex } from "./local-catalog";
import { SHOP_SETTINGS } from "./shop-settings-key";
import { stockDeltas } from "./stock-effects";
import { markDone, markFailed, markRejected, nextBatch, resetSending } from "./outbox";
import {
  pullSchema,
  pushResponseSchema,
  type Pull,
  type PushResponse,
} from "./sync-schemas";

/** Les mêmes clés que `catalog-sync.ts` : la copie reste lisible par tout le reste de l'application. */
export const CATALOG_SYNCED_AT = "catalog.syncedAt";
export const SYNC_CURSOR = "sync.cursor";
export { SHOP_SETTINGS };

const PUSH_BATCH = 100;
/** Posée pendant un envoi : encore là au suivant, c'est que la réponse ne nous est jamais arrivée. */
const PUSH_UNANSWERED = "sync.unanswered";
/** Un envoi muet est abandonné puis repris : chaque opération ne s'applique qu'une fois (SYN-02). */
const SYNC_TIMEOUT_MS = 60_000;
const PULL_PAGE = 500;
/** Garde-fou : au-delà, on s'arrête et on reprend au prochain tour. */
const MAX_PAGES = 100;

/** Ce que le moteur demande au serveur : remplaçable dans les tests. */
export interface SyncApi {
  push(operations: unknown[]): Promise<PushResponse>;
  pull(since: string): Promise<Pull>;
}

export const httpSyncApi: SyncApi = {
  push: (operations) =>
    api.post("/sync/push", { operations }, pushResponseSchema, {
      timeoutMs: SYNC_TIMEOUT_MS,
    }),
  pull: (since) => api.get("/sync/pull", pullSchema, { since, limit: PULL_PAGE }),
};

export interface PushSummary {
  sent: number;
  done: number;
  toCheck: number;
  rejected: number;
  /** Reste des opérations à renvoyer plus tard (serveur occupé, réseau coupé). */
  incomplete: boolean;
}

/**
 * Une vente mise en file par une version précédente de l'application ne porte pas encore le prix
 * payé : il est repris de la vente gardée sur l'appareil.
 */
async function payloadOf(db: BoutiqueDb, op: OutboxOperation): Promise<unknown> {
  if (op.type !== "sale.create") return op.payload;
  const parsed = queuedSaleSchema.safeParse(op.payload);
  if (!parsed.success) return op.payload;
  const sale = await db.sales.get(op.entityId);
  if (sale === undefined || sale.lignes.length !== parsed.data.lignes.length) {
    return op.payload;
  }
  return {
    ...parsed.data,
    lignes: parsed.data.lignes.map((line, i) => ({
      ...line,
      prixUnitaire: line.prixUnitaire ?? sale.lignes[i]?.prixUnitaire,
    })),
  };
}

const queuedSaleSchema = z.looseObject({
  lignes: z.array(z.looseObject({ prixUnitaire: z.number().optional() })),
});

async function toWire(
  db: BoutiqueDb,
  op: OutboxOperation,
): Promise<Record<string, unknown>> {
  return {
    opId: op.opId,
    type: op.type,
    entityId: op.entityId,
    occurredAt: op.occurredAt,
    payload: await payloadOf(db, op),
    userId: op.userId,
  };
}

/**
 * Envoie la file dans l'ordre de création (SYN-06). Une opération acceptée (appliquée ou « à vérifier »)
 * quitte la file ; une opération refusée y reste avec son motif ; une opération « en attente » repartira.
 * Une coupure réseau arrête l'envoi : tout ce qui n'a pas reçu de réponse reste dans la file.
 */
export async function pushPending(
  db: BoutiqueDb,
  server: SyncApi = httpSyncApi,
): Promise<PushSummary> {
  const summary: PushSummary = {
    sent: 0,
    done: 0,
    toCheck: 0,
    rejected: 0,
    incomplete: false,
  };
  for (let round = 0; round < MAX_PAGES; round += 1) {
    const batch = (await nextBatch(db, PUSH_BATCH)).filter(
      (op) => op.status !== "rejected",
    );
    if (batch.length === 0) {
      return summary;
    }
    const unanswered = (await db.meta.get(PUSH_UNANSWERED)) !== undefined;
    await db.meta.put({ key: PUSH_UNANSWERED, value: "1" });
    let response: PushResponse;
    try {
      response = await server.push(await Promise.all(batch.map((op) => toWire(db, op))));
    } catch (error) {
      await Promise.all(
        batch.map((op) => markFailed(db, op.opId, "Le serveur n'a pas répondu.")),
      );
      throw error;
    }
    // Le serveur avait peut-être déjà appliqué ces opérations pendant qu'on les croyait en
    // attente : le stock de l'appareil les a alors comptées deux fois. On le reprend en entier.
    if (unanswered) await db.meta.delete(SYNC_CURSOR);
    await db.meta.delete(PUSH_UNANSWERED);
    summary.sent += batch.length;
    const byId = new Map(response.resultats.map((r) => [r.opId, r]));
    const accepted: string[] = [];
    for (const op of batch) {
      const result = byId.get(op.opId);
      if (result === undefined || result.statut === "EN_ATTENTE") {
        await markFailed(db, op.opId, result?.erreur ?? "Le serveur n'a pas terminé.");
        summary.incomplete = true;
      } else if (result.statut === "REJETEE") {
        await markRejected(db, op.opId, result.erreur ?? "Opération refusée.");
        summary.rejected += 1;
      } else {
        accepted.push(op.opId);
        if (op.type === "sale.create" && result.numero) {
          // Le numéro du serveur fait foi : il remplace celui de l'appareil s'il était déjà pris.
          await db.sales.update(op.entityId, { numero: result.numero });
        }
        if (result.statut === "A_VERIFIER") summary.toCheck += 1;
        else summary.done += 1;
      }
    }
    await markDone(db, accepted);
    await dropProvisional(
      db,
      batch.filter((op) => accepted.includes(op.opId)),
    );
    if (summary.incomplete) {
      return summary;
    }
  }
  return summary;
}

/**
 * Une catégorie ou une unité créée ici peut avoir rejoint celle du même nom sur le serveur :
 * la ligne de l'appareil est retirée, et la réception qui suit ramène la bonne.
 */
async function dropProvisional(
  db: BoutiqueDb,
  done: readonly OutboxOperation[],
): Promise<void> {
  for (const op of done) {
    if (op.type === "category.create") await db.categories.delete(op.entityId);
    if (op.type === "unit.create") await db.units.delete(op.entityId);
    if (op.type === "category.create" || op.type === "unit.create") {
      await db.meta.delete(SYNC_CURSOR);
    }
  }
}

/** Ce que les ventes encore dans la file ont déjà retiré du stock local, par produit. */
async function pendingSaleQuantities(db: BoutiqueDb): Promise<Map<string, number>> {
  const waiting = new Set(
    (await db.outbox.filter((op) => op.type === "sale.create").toArray()).map(
      (op) => op.entityId,
    ),
  );
  const totals = new Map<string, number>();
  if (waiting.size === 0) {
    return totals;
  }
  for (const sale of await db.sales.bulkGet([...waiting])) {
    if (sale === undefined || sale.annulee !== undefined) continue;
    for (const line of sale.lignes) {
      totals.set(line.productId, (totals.get(line.productId) ?? 0) + line.quantite);
    }
  }
  return totals;
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

/** Retire de la copie locale les fiches que l'administrateur a supprimées. */
async function removeDeleted(db: BoutiqueDb, deleted: Pull["supprimes"]): Promise<void> {
  const ids = (entity: Pull["supprimes"][number]["entity"]): string[] =>
    deleted.filter((d) => d.entity === entity).map((d) => d.id);
  const products = ids("product");
  await db.products.bulkDelete(products);
  await db.stock.bulkDelete(products);
  await db.packagings.where("productId").anyOf(products).delete();
  await db.categories.bulkDelete(ids("category"));
  await db.customers.bulkDelete(ids("customer"));
}

/** Écrit une page reçue du serveur, en une seule transaction. */
async function applyPull(db: BoutiqueDb, page: Pull, now: Date): Promise<void> {
  const pending = await pendingSaleQuantities(db);
  // Sorties et réceptions faites ici et pas encore reçues par le serveur.
  for (const [productId, delta] of stockDeltas(await db.outbox.toArray())) {
    pending.set(productId, (pending.get(productId) ?? 0) - delta);
  }
  await db.transaction(
    "rw",
    [
      db.products,
      db.packagings,
      db.stock,
      db.units,
      db.categories,
      db.customers,
      db.meta,
      db.outbox,
    ],
    async () => {
      await db.products.bulkPut(
        page.produits.map((p) => ({
          id: p.id,
          nom: p.nom,
          categoryId: p.categoryId,
          unitId: p.unitId,
          supplierId: p.supplierId,
          prixVente: p.prixVente,
          prixMin: p.prixMin,
          prixMinGros: p.prixMinGros,
          ...(p.prixAchat !== undefined ? { prixAchat: p.prixAchat } : {}),
          ...(p.coutRevient !== undefined ? { coutRevient: p.coutRevient } : {}),
          seuilAlerte: p.seuilAlerte,
          codeBarres: p.codeBarres,
          imageUrl: p.imageUrl ?? null,
          createdAt: p.createdAt,
          actif: p.actif,
        })),
      );
      await db.packagings.bulkPut(page.conditionnements);
      await db.units.bulkPut(page.unites);
      await db.categories.bulkPut(page.categories);
      await db.customers.bulkPut(
        page.clients.map((c) => ({ id: c.id, nom: c.nom, telephone: c.telephone })),
      );
      // Stock local = stock du serveur moins les ventes de l'appareil que le serveur n'a pas encore reçues.
      await db.stock.bulkPut(
        page.stocks.map((s) => ({
          productId: s.productId,
          quantite: round3(s.quantite - (pending.get(s.productId) ?? 0)),
        })),
      );
      if (page.appareil !== null && page.appareil !== undefined) {
        await noteServerReceiptCounter(
          db,
          page.appareil.code,
          page.appareil.dernierNumero,
        );
      }
      await removeDeleted(db, page.supprimes);
      // Ce qui a été créé ou modifié ici et attend encore reste visible par-dessus.
      const waiting = await db.outbox
        .where("status")
        .anyOf("pending", "sending", "error")
        .sortBy("seq");
      await db.meta.bulkPut([
        { key: SYNC_CURSOR, value: page.cursor },
        { key: SHOP_SETTINGS, value: JSON.stringify(page.boutique) },
        { key: CATALOG_SYNCED_AT, value: now.toISOString() },
      ]);
      // Après les réglages reçus : un plafond changé ici et pas encore parti reste en place.
      for (const op of waiting) await applyCatalogEffect(db, op);
    },
  );
}

export interface PullSummary {
  pages: number;
  rows: number;
}

/** Reçoit tout ce qui a changé depuis le curseur de l'appareil, page après page (SYN-03). */
export async function pullChanges(
  db: BoutiqueDb,
  server: SyncApi = httpSyncApi,
  now: () => Date = () => new Date(),
): Promise<PullSummary> {
  const summary: PullSummary = { pages: 0, rows: 0 };
  let cursor = (await db.meta.get(SYNC_CURSOR))?.value ?? "0";
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await server.pull(cursor);
    await applyPull(db, result, now());
    prefetchProductImages(result.produits.map((p) => p.imageUrl));
    summary.pages += 1;
    summary.rows +=
      result.produits.length +
      result.conditionnements.length +
      result.clients.length +
      result.stocks.length +
      result.categories.length +
      result.supprimes.length +
      result.unites.length;
    cursor = result.cursor;
    if (!result.hasMore) break;
  }
  resetCatalogIndex();
  return summary;
}

export interface SyncResult {
  push: PushSummary;
  pull: PullSummary | null;
}

/** Un tour complet : envoyer, puis recevoir. Une coupure réseau remonte en erreur. */
export async function syncOnce(
  db: BoutiqueDb = getDb(),
  server: SyncApi = httpSyncApi,
  now: () => Date = () => new Date(),
): Promise<SyncResult> {
  await resetSending(db);
  const push = await pushPending(db, server);
  const pull = await pullChanges(db, server, now);
  return { push, pull };
}

/** Une panne qui se réessaie (réseau, serveur) par opposition à un refus définitif. */
export function isRetryable(error: unknown): boolean {
  if (isOfflineError(error)) return true;
  return typeof error === "object" && error !== null && "status" in error
    ? Number((error as { status: unknown }).status) >= 500
    : true;
}
