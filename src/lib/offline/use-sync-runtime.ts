"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getSyncRuntime, type SyncState } from "./sync-runtime";

const SERVER_STATE: SyncState = {
  phase: "idle",
  lastSyncAt: null,
  lastError: null,
  failures: 0,
  nextRetryAt: null,
};

/** Lance le moteur de synchronisation tant que la session est utilisable, et demande à garder les données (SYN-09). */
export function useSyncRuntime(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    void navigator.storage?.persist?.();
    const runtime = getSyncRuntime();
    runtime.start();
    return () => runtime.stop();
  }, [enabled]);
}

/** L'état du moteur : phase, dernier succès, dernière erreur. */
export function useSyncState(): SyncState {
  const runtime = typeof window === "undefined" ? null : getSyncRuntime();
  return useSyncExternalStore(
    (listener) => runtime?.subscribe(listener) ?? (() => undefined),
    () => runtime?.getState() ?? SERVER_STATE,
    () => SERVER_STATE,
  );
}
