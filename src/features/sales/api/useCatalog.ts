"use client";

import { useEffect, useState } from "react";
import type { CatalogIndex } from "@/lib/offline/catalog-index";
import { loadCatalogIndex } from "@/lib/offline/local-catalog";

/** Le catalogue de l'appareil : `undefined` en cours de lecture, `null` s'il n'a jamais été copié. */
export function useCatalog(version: number): CatalogIndex | null | undefined {
  const [index, setIndex] = useState<CatalogIndex | null | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    void loadCatalogIndex().then((loaded) => {
      if (!cancelled) setIndex(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [version]);
  return index;
}
