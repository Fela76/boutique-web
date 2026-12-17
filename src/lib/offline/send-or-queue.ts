import { api } from "@/lib/api/client";
import { ApiError, isApiError } from "@/lib/api/errors";
import { applyCatalogEffect } from "./catalog-effects";
import { getDb, type OperationType } from "./db";
import { resetCatalogIndex } from "./local-catalog";
import { enqueue } from "./outbox";
import { stockDeltas } from "./stock-effects";
import { pushResponseSchema } from "./sync-schemas";

/** Qui fait l'opération : la personne connectée. */
export interface Author {
  id: string;
  deviceId?: string | null | undefined;
}

export interface Operation {
  type: OperationType;
  entityId: string;
  payload: unknown;
  /** Gardé sur l'appareil pour l'affichage en attendant l'envoi ; ne part jamais au serveur. */
  local?: unknown;
}

const TIMEOUT_MS = 15_000;

/** Coupure, délai dépassé ou serveur en panne : l'opération peut attendre et repartir. */
function canWait(error: unknown): boolean {
  return isApiError(error) && (error.status === 0 || error.status >= 500);
}

/** Met l'opération dans la file et applique son effet sur le stock de l'appareil, ensemble. */
export async function queueOperation(
  op: Operation,
  author: Author | undefined,
  opId?: string,
): Promise<void> {
  if (author === undefined) {
    throw new ApiError({ status: 0, code: "NETWORK", message: "Pas de connexion." });
  }
  const db = getDb();
  const tables = [
    db.outbox,
    db.stock,
    db.products,
    db.packagings,
    db.units,
    db.categories,
    db.customers,
    db.meta,
  ];
  await db.transaction("rw", tables, async () => {
    await applyCatalogEffect(db, op);
    await enqueue(db, {
      ...op,
      ...(opId === undefined ? {} : { opId }),
      userId: author.id,
      deviceId: author.deviceId ?? "navigateur",
    });
    for (const [productId, delta] of stockDeltas([op])) {
      const row = await db.stock.get(productId);
      await db.stock.put({
        productId,
        quantite: Math.round(((row?.quantite ?? 0) + delta) * 1000) / 1000,
      });
    }
  });
  resetCatalogIndex();
}

/** Y a-t-il déjà des opérations en route vers le serveur ? */
export async function hasWaiting(): Promise<boolean> {
  return (await waitingCount()) > 0;
}

async function waitingCount(): Promise<number> {
  try {
    return await getDb()
      .outbox.where("status")
      .anyOf("pending", "sending", "error")
      .count();
  } catch {
    // Pas de stockage sur cet appareil : rien ne peut attendre, on envoie en direct.
    return 0;
  }
}

/**
 * Pour une écriture que sa route HTTP ne sait pas reconnaître deux fois (paiement, réception) : elle
 * part par `/sync/push`, avec son numéro d'opération. Si la réponse se perd, la même opération est
 * mise en file avec le même numéro, et le serveur ne la fera pas une deuxième fois (SYN-02).
 */
export async function sendOrQueue(
  op: Operation,
  author: Author | undefined,
): Promise<{ queued: boolean }> {
  const waiting = await waitingCount();
  // Ce qui attend déjà part d'abord : une réception ne double pas son achat.
  if (waiting > 0) {
    await queueOperation(op, author);
    return { queued: true };
  }
  const opId = crypto.randomUUID();
  let result;
  try {
    const response = await api.post(
      "/sync/push",
      {
        operations: [
          {
            opId,
            type: op.type,
            entityId: op.entityId,
            occurredAt: new Date().toISOString(),
            payload: op.payload,
          },
        ],
      },
      pushResponseSchema,
      { timeoutMs: TIMEOUT_MS },
    );
    result = response.resultats[0];
  } catch (error) {
    if (!canWait(error)) throw error;
  }
  if (result === undefined || result.statut === "EN_ATTENTE") {
    await queueOperation(op, author, opId);
    return { queued: true };
  }
  if (result.statut === "REJETEE") {
    throw new ApiError({
      status: 422,
      message: result.erreur ?? "Opération refusée.",
      code: result.code ?? undefined,
    });
  }
  return { queued: false };
}
