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
import { isApiError, isOfflineError } from "@/lib/api/errors";
import { keys } from "@/lib/api/query-keys";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { findLocalBarcode, fromServerOrDevice } from "@/lib/offline/local-products";
import {
  clearDraft,
  draftValidation,
  isDraft,
  localInventory,
  localLine,
  openDraft,
  removeDraftCount,
  setDraftCount,
  startDraft,
  stockChanges,
} from "@/lib/offline/pending-inventories";
import { saveOrQueue } from "@/lib/offline/save-or-queue";
import { sendOrQueue } from "@/lib/offline/send-or-queue";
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

const TIMEOUT_MS = 15_000;

/** `GET /inventories/:id` : la session et ses lignes, ou celle que seul l'appareil connaît. */
export function useInventory(id: string): UseQueryResult<InventoryDetail> {
  return useQuery({
    queryKey: keys.inventories.detail(id),
    queryFn: async () => {
      const local = await localInventory(id);
      return local === null
        ? api.get(`/inventories/${id}`, inventoryDetailSchema)
        : inventoryDetailSchema.parse(local);
    },
  });
}

/**
 * `POST /inventories` : ouvre une session ; refusée s'il en existe déjà une en cours. Sans
 * Internet, la session commence sur l'appareil et partira entière à sa validation.
 */
export function useCreateInventory(): UseMutationResult<InventoryDetail, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const draft = await openDraft();
      if (draft !== null) return inventoryDetailSchema.parse(draft);
      try {
        return await api.post("/inventories", {}, inventoryDetailSchema, {
          timeoutMs: TIMEOUT_MS,
        });
      } catch (error) {
        if (!isOfflineError(error)) throw error;
        const open = queryClient
          .getQueriesData<InfiniteData<Page<InventorySummary>>>({
            queryKey: [...keys.inventories.all, "list"],
          })
          .flatMap(([, data]) => data?.pages.flatMap((page) => page.items) ?? [])
          .find((row) => row.statut === "EN_COURS");
        return open === undefined
          ? inventoryDetailSchema.parse(await startDraft())
          : { ...open, lignes: [], nbEcarts: 0, totalEcart: 0 };
      }
    },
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
  const author = useCurrentUser().data;
  return useMutation({
    mutationFn: async ({ productId, quantiteComptee }) => {
      if (await isDraft(inventoryId)) return setDraftCount(productId, quantiteComptee);
      const line = await localLine(productId, quantiteComptee).catch(() => null);
      return saveOrQueue<InventoryLine>({
        author,
        direct: () =>
          api.put(
            `/inventories/${inventoryId}/items/${productId}`,
            { quantiteComptee },
            inventoryLineSchema,
            { timeoutMs: TIMEOUT_MS },
          ),
        operation: () => ({
          type: "inventory.count",
          entityId: inventoryId,
          payload: { productId, quantiteComptee },
          local: { line },
        }),
        local: () => inventoryLineSchema.parse(line),
      });
    },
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
  const author = useCurrentUser().data;
  return useMutation({
    mutationFn: async (productId: string) => {
      if (await isDraft(inventoryId)) return removeDraftCount(productId);
      return saveOrQueue<void>({
        author,
        direct: () => api.delete(`/inventories/${inventoryId}/items/${productId}`),
        operation: () => ({
          type: "inventory.uncount",
          entityId: inventoryId,
          payload: { productId },
        }),
        local: () => undefined,
      });
    },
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
  const author = useCurrentUser().data;
  return useMutation({
    mutationFn: async () => {
      const draft = (await isDraft(inventoryId)) ? await draftValidation() : null;
      if (draft !== null) {
        await sendOrQueue(draft.operation, author);
        await clearDraft();
        return inventoryDetailSchema.parse(draft.detail);
      }
      const shown = queryClient.getQueryData<InventoryDetail>(
        keys.inventories.detail(inventoryId),
      );
      return saveOrQueue<InventoryDetail>({
        author,
        direct: () =>
          api.post(`/inventories/${inventoryId}/validate`, {}, inventoryDetailSchema, {
            timeoutMs: TIMEOUT_MS,
          }),
        operation: () => ({
          type: "inventory.validate",
          entityId: inventoryId,
          payload: {},
          local: { stock: stockChanges(shown?.lignes ?? []) },
        }),
        local: () => inventoryDetailSchema.parse({ ...shown, statut: "VALIDE" }),
      });
    },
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
  const author = useCurrentUser().data;
  return useMutation({
    mutationFn: async () => {
      const shown = queryClient.getQueryData<InventoryDetail>(
        keys.inventories.detail(inventoryId),
      );
      if (await isDraft(inventoryId)) {
        await clearDraft();
        return inventoryDetailSchema.parse({ ...shown, statut: "ABANDONNE" });
      }
      return saveOrQueue<InventoryDetail>({
        author,
        direct: () =>
          api.post(`/inventories/${inventoryId}/abandon`, {}, inventoryDetailSchema, {
            timeoutMs: TIMEOUT_MS,
          }),
        operation: () => ({
          type: "inventory.abandon",
          entityId: inventoryId,
          payload: {},
        }),
        local: () => inventoryDetailSchema.parse({ ...shown, statut: "ABANDONNE" }),
      });
    },
    onSuccess: async (detail) => {
      queryClient.setQueryData(keys.inventories.detail(inventoryId), detail);
      await queryClient.invalidateQueries({ queryKey: keys.inventories.all });
    },
  });
}

/** Cherche un produit par son code-barres (ou celui de son carton) ; `null` : code inconnu. */
export async function findProductByBarcode(code: string): Promise<ProductChoice | null> {
  try {
    const result = await fromServerOrDevice<{ produit: ProductChoice }>(
      () =>
        api.get(
          `/products/by-barcode/${encodeURIComponent(code.trim())}`,
          barcodeResultSchema,
        ),
      async () => {
        const produit = await findLocalBarcode(code.trim());
        return produit === null ? null : { produit };
      },
    );
    return result.produit;
  } catch (error) {
    if (isApiError(error) && error.status === 404) {
      return null;
    }
    throw error;
  }
}
