"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * `true` quand la requête CSS correspond (ex. « (min-width: 768px) »). Sert à ne
 * rendre qu'une seule fois un bloc dont la place change selon la largeur ; avant
 * l'hydratation, et dans les tests (pas de `matchMedia`), c'est `false`.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== "function") return () => undefined;
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query],
  );
  const snapshot = useCallback(
    () => typeof window.matchMedia === "function" && window.matchMedia(query).matches,
    [query],
  );
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
