"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type UseInfiniteQueryResult,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { api, type Page } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";
import { keys } from "@/lib/api/query-keys";
import { withLine, withoutLine } from "../lib/inventory-totals";
import type { InventoriesApiQuery } from "../lib/inventories-query";
import {
  barcodeResultSchema,
  inventoryDetailSchema,
  inventoryLineSchema,
  inventorySummarySchema,
  type InventoryDetail,
  type InventoryLine,
  type InventorySummary,
} from "./inventory-schemas";
import type { ProductChoice } from "./schemas";

const PAGE_SIZE = 20;

/** `GET /inventories` : l'historique, 20 par page, « Voir plus » pour la suite. */
export function useInventories(
  query: InventoriesApiQuery,
): UseInfiniteQueryResult<InfiniteData<Page<InventorySummary>>> {
  return useInfiniteQuery({
    queryKey: keys.inventories.list(query),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.getPage("/inventories", inventorySummarySchema, {
        ...query,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
}

/** `GET /inventories/:id` : la session et ses lignes. */
export function useInventory(id: string): UseQueryResult<InventoryDetail> {
  return useQuery({
    queryKey: keys.inventories.detail(id),
    queryFn: () => api.get(`/inventories/${id}`, inventoryDetailSchema),
  });
}

/** `POST /inventories` : ouvre une session ; refusée s'il en existe déjà une en cours. */
export function useCreateInventory(): UseMutationResult<InventoryDetail, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/inventories", {}, inventoryDetailSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.inventories.all }),
  });
}

/** `PUT /inventories/:id/items/:productId` : ajoute ou remplace un comptage. */
export function useSetCount(
  inventoryId: string,
): UseMutationResult<
  InventoryLine,
  Error,
  { productId: string; quantiteComptee: number }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, quantiteComptee }) =>
      api.put(
        `/inventories/${inventoryId}/items/${productId}`,
        { quantiteComptee },
        inventoryLineSchema,
      ),
    // La ligne revient avec son écart : on met la session à jour sans la recharger.
    onSuccess: (line) => {
      queryClient.setQueryData<InventoryDetail>(
        keys.inventories.detail(inventoryId),
        (detail) => (detail === undefined ? detail : withLine(detail, line)),
      );
      return queryClient.invalidateQueries({
        queryKey: [...keys.inventories.all, "list"],
      });
    },
  });
}

/** `DELETE /inventories/:id/items/:productId` : retire un produit de la session. */
export function useRemoveCount(
  inventoryId: string,
): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (productId: string) =>
      api.delete(`/inventories/${inventoryId}/items/${productId}`),
    onSuccess: (_result, productId) => {
      queryClient.setQueryData<InventoryDetail>(
        keys.inventories.detail(inventoryId),
        (detail) => (detail === undefined ? detail : withoutLine(detail, productId)),
      );
      return queryClient.invalidateQueries({
        queryKey: [...keys.inventories.all, "list"],
      });
    },
  });
}

/** Valider ajuste le stock : les listes de stock et de produits sont à recharger. */
export function useValidateInventory(
  inventoryId: string,
): UseMutationResult<InventoryDetail, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.post(`/inventories/${inventoryId}/validate`, {}, inventoryDetailSchema),
    onSuccess: async (detail) => {
      queryClient.setQueryData(keys.inventories.detail(inventoryId), detail);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.inventories.all }),
        queryClient.invalidateQueries({ queryKey: keys.stock.all }),
        queryClient.invalidateQueries({ queryKey: keys.products.all }),
      ]);
    },
  });
}

export function useAbandonInventory(
  inventoryId: string,
): UseMutationResult<InventoryDetail, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.post(`/inventories/${inventoryId}/abandon`, {}, inventoryDetailSchema),
    onSuccess: async (detail) => {
      queryClient.setQueryData(keys.inventories.detail(inventoryId), detail);
      await queryClient.invalidateQueries({ queryKey: keys.inventories.all });
    },
  });
}

/** Cherche un produit par son code-barres (ou celui de son carton) ; `null` : code inconnu. */
export async function findProductByBarcode(code: string): Promise<ProductChoice | null> {
  try {
    const result = await api.get(
      `/products/by-barcode/${encodeURIComponent(code.trim())}`,
      barcodeResultSchema,
    );
    return result.produit;
  } catch (error) {
    if (isApiError(error) && error.status === 404) {
      return null;
    }
    throw error;
  }
}
