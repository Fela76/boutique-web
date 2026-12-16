import type { BoutiqueDb, OperationType, OutboxOperation } from "./db";

/**
 * File d'attente des opérations à synchroniser.
 *
 * Une opération est écrite dans la MÊME transaction Dexie que la donnée locale
 * qu'elle décrit (vente + lignes + stock + opération) : si une partie échoue,
 * rien n'est écrit. `opId` est un UUID généré ici ; l'API l'utilise pour ne
 * jamais appliquer deux fois la même opération.
 */
export interface NewOperation {
  /** Donné quand l'opération a déjà été tentée en direct : elle repart avec le même numéro. */
  opId?: string;
  type: OperationType;
  entityId: string;
  local?: unknown;
  userId: string;
  deviceId: string;
  payload: unknown;
  occurredAt?: string;
}

export async function enqueue(db: BoutiqueDb, op: NewOperation): Promise<string> {
  const opId = op.opId ?? crypto.randomUUID();
  await db.outbox.add({
    opId,
    type: op.type,
    entityId: op.entityId,
    userId: op.userId,
    deviceId: op.deviceId,
    payload: op.payload,
    ...(op.local === undefined ? {} : { local: op.local }),
    occurredAt: op.occurredAt ?? new Date().toISOString(),
    status: "pending",
    attempts: 0,
    lastError: null,
  });
  return opId;
}

/** Prochain lot à envoyer, dans l'ordre de création (SYN-06). */
export function nextBatch(db: BoutiqueDb, size = 50): Promise<OutboxOperation[]> {
  return db.outbox
    .where("status")
    .anyOf("pending", "error")
    .sortBy("seq")
    .then((ops) => ops.slice(0, size));
}

export function pendingCount(db: BoutiqueDb): Promise<number> {
  return db.outbox.count();
}

/** Retire les opérations acceptées par l'API (appliquées ou « à vérifier »). */
export async function markDone(db: BoutiqueDb, opIds: readonly string[]): Promise<void> {
  await db.outbox
    .where("opId")
    .anyOf([...opIds])
    .delete();
}

/** Le serveur a refusé l'opération pour de bon : elle reste visible, avec son motif, et n'est plus renvoyée seule. */
export async function markRejected(
  db: BoutiqueDb,
  opId: string,
  error: string,
): Promise<void> {
  const op = await db.outbox.where("opId").equals(opId).first();
  if (op?.seq === undefined) {
    return;
  }
  await db.outbox.update(op.seq, {
    status: "rejected",
    attempts: op.attempts + 1,
    lastError: error,
  });
}

/** « Réessayer » : les opérations en erreur ou refusées repartent au prochain envoi. */
export async function retryAll(db: BoutiqueDb): Promise<void> {
  await db.outbox
    .where("status")
    .anyOf("error", "rejected", "sending")
    .modify({ status: "pending" });
}

/** Une opération restée « en cours d'envoi » (fermeture brutale) repart au démarrage. */
export async function resetSending(db: BoutiqueDb): Promise<void> {
  await db.outbox.where("status").equals("sending").modify({ status: "pending" });
}

/** Date de la plus ancienne opération pas encore acceptée, ou `null` (SYN-08 : alerte après 24 h). */
export async function oldestWaitingAt(db: BoutiqueDb): Promise<string | null> {
  const ops = await db.outbox.toArray();
  if (ops.length === 0) {
    return null;
  }
  return ops.map((op) => op.occurredAt).sort()[0] ?? null;
}

/** Garde l'opération avec son erreur : elle n'est jamais perdue en silence. */
export async function markFailed(
  db: BoutiqueDb,
  opId: string,
  error: string,
): Promise<void> {
  const op = await db.outbox.where("opId").equals(opId).first();
  if (op?.seq === undefined) {
    return;
  }
  await db.outbox.update(op.seq, {
    status: "error",
    attempts: op.attempts + 1,
    lastError: error,
  });
}

/** Délai avant nouvelle tentative : 5 s, 30 s, 2 min, puis 10 min. */
export function retryDelayMs(attempts: number): number {
  const steps = [5_000, 30_000, 120_000];
  return steps[attempts] ?? 600_000;
}
