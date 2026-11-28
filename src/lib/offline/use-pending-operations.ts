"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getDb } from "./db";
import { pendingCount } from "./outbox";

/** Nombre d'opérations en attente d'envoi, mis à jour en direct. */
export function usePendingOperations(): number {
  return useLiveQuery(() => pendingCount(getDb()), [], 0);
}
