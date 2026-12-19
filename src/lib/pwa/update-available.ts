"use client";

import { useSyncExternalStore } from "react";

/**
 * Une nouvelle version de l'application attend (service worker « waiting »). Le composant qui
 * enregistre le service worker la publie ici ; « À propos » la lit pour proposer « Recharger ».
 */
let waiting: ServiceWorker | null = null;
let apply: (() => void) | null = null;
const listeners = new Set<() => void>();

export function publishUpdate(
  worker: ServiceWorker | null,
  onApply: (() => void) | null,
): void {
  waiting = worker;
  apply = onApply;
  listeners.forEach((listener) => listener());
}

export interface UpdateState {
  available: boolean;
  apply: () => void;
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export function useUpdateAvailable(): UpdateState {
  const worker = useSyncExternalStore(
    subscribe,
    () => waiting,
    () => null,
  );
  return {
    available: worker !== null,
    apply: () => {
      apply?.();
      worker?.postMessage({ type: "SKIP_WAITING" });
    },
  };
}
