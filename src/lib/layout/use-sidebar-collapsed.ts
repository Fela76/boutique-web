"use client";

import { useCallback, useSyncExternalStore } from "react";

const KEY = "boutik-menu-reduit";
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function read(): boolean {
  return window.localStorage.getItem(KEY) === "1";
}

/** Menu latéral de l'ordinateur réduit ou non ; le choix reste sur l'appareil. */
export function useSidebarCollapsed(): [boolean, (collapsed: boolean) => void] {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((next: boolean) => {
    window.localStorage.setItem(KEY, next ? "1" : "0");
    for (const listener of listeners) listener();
  }, []);
  return [collapsed, set];
}
