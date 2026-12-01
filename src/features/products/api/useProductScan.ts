"use client";

import { useCallback } from "react";
import { api } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";
import { loadCatalogIndex } from "@/lib/offline/local-catalog";
import { lookupProductByCode, type LookupResult } from "../lib/scan-lookup";
import { scanResultSchema } from "./schemas";

/** Retrouve un produit par son code-barres (produit ou conditionnement), sur l'appareil d'abord. */
export function useProductScan(): { lookup: (code: string) => Promise<LookupResult> } {
  const lookup = useCallback(
    (code: string) =>
      lookupProductByCode(code, {
        async findLocal(value) {
          const match = (await loadCatalogIndex())?.findByBarcode(value) ?? null;
          return match === null
            ? null
            : {
                productId: match.product.id,
                packagingName: match.packaging?.nom ?? null,
              };
        },
        async findOnServer(value) {
          try {
            const result = await api.get(
              `/products/by-barcode/${encodeURIComponent(value)}`,
              scanResultSchema,
            );
            return {
              productId: result.produit.id,
              packagingName: result.conditionnement?.nom ?? null,
            };
          } catch (error) {
            if (isApiError(error) && error.status === 404) return null;
            throw error;
          }
        },
      }),
    [],
  );
  return { lookup };
}
