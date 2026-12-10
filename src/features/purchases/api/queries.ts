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
import * as z from "zod";
import { api, type Page } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import type { ReceptionPayload } from "../lib/reception-draft";
import type { PurchasesApiQuery } from "../lib/purchases-query";
import {
  packagingChoiceSchema,
  purchasableProductSchema,
  purchaseDetailSchema,
  purchaseSummarySchema,
  supplierChoiceSchema,
  type PackagingChoice,
  type PaymentMethod,
  type PurchasableProduct,
  type PurchaseDetail,
  type PurchasePayload,
  type PurchaseSummary,
  type SupplierChoice,
} from "./schemas";

const PAGE_SIZE = 20;

/** `GET /purchases` : pages de 20, la suivante s'ajoute avec « Voir plus ». */
export function usePurchases(
  query: PurchasesApiQuery,
): UseInfiniteQueryResult<InfiniteData<Page<PurchaseSummary>>> {
  return useInfiniteQuery({
    queryKey: keys.purchases.list(query),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.getPage("/purchases", purchaseSummarySchema, {
        ...query,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
}

/** `GET /purchases/:id`. */
export function usePurchase(id: string): UseQueryResult<PurchaseDetail> {
  return useQuery({
    queryKey: keys.purchases.detail(id),
    queryFn: () => api.get(`/purchases/${id}`, purchaseDetailSchema),
  });
}

/** `POST /purchases` : le stock n'augmente qu'à la réception, mais la dette du fournisseur change. */
export function useCreatePurchase(): UseMutationResult<
  PurchaseDetail,
  Error,
  PurchasePayload
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PurchasePayload) =>
      api.post("/purchases", payload, purchaseDetailSchema),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.purchases.all }),
        queryClient.invalidateQueries({ queryKey: keys.suppliers.all }),
        // Marchandise reçue ou fournisseur retenu : le stock et les fiches changent.
        queryClient.invalidateQueries({ queryKey: keys.stock.all }),
        queryClient.invalidateQueries({ queryKey: keys.products.all }),
      ]);
    },
  });
}

/** Les produits actifs qui correspondent à la recherche (20 au plus), pour les ajouter à l'achat. */
export function useProductsToBuy(search: string): UseQueryResult<PurchasableProduct[]> {
  const text = search.trim();
  return useQuery({
    queryKey: keys.purchases.products({ search: text }),
    queryFn: async () =>
      (
        await api.getPage("/products", purchasableProductSchema, {
          actif: true,
          sortBy: "nom",
          sortOrder: "asc",
          page: 1,
          limit: PAGE_SIZE,
          ...(text.length >= 2 ? { search: text } : {}),
        })
      ).items,
  });
}

/** Les conditionnements actifs d'un produit : « Carton (24) », « Pack (6) ». */
export async function fetchPackagings(productId: string): Promise<PackagingChoice[]> {
  return api.get(
    `/products/${productId}/packagings`,
    z.array(packagingChoiceSchema.extend({ actif: z.boolean().optional() })),
  );
}

/** Les fournisseurs actifs pour la liste déroulante du formulaire. */
export function useSupplierChoices(): UseQueryResult<SupplierChoice[]> {
  return useQuery({
    queryKey: keys.purchases.suppliers(),
    queryFn: async () =>
      (
        await api.getPage("/suppliers", supplierChoiceSchema, {
          actif: true,
          sortBy: "nom",
          sortOrder: "asc",
          page: 1,
          limit: 100,
        })
      ).items,
  });
}

/** Un produit et ses conditionnements, pour préremplir une ligne (depuis « À commander »). */
export async function fetchProductToBuy(
  productId: string,
): Promise<{ product: PurchasableProduct; packagings: PackagingChoice[] }> {
  const [product, packagings] = await Promise.all([
    api.get(`/products/${productId}`, purchasableProductSchema),
    fetchPackagings(productId),
  ]);
  return { product, packagings };
}

/**
 * `POST /purchases/:id/receptions` : le stock augmente de ce qui est reçu, les coûts de
 * revient des produits changent, l'état de réception de l'achat aussi.
 */
export function useReceive(
  purchaseId: string,
): UseMutationResult<PurchaseDetail, Error, ReceptionPayload> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ReceptionPayload) =>
      api.post(`/purchases/${purchaseId}/receptions`, payload, purchaseDetailSchema),
    onSuccess: async (detail) => {
      queryClient.setQueryData(keys.purchases.detail(purchaseId), detail);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.purchases.all }),
        queryClient.invalidateQueries({ queryKey: keys.stock.all }),
        queryClient.invalidateQueries({ queryKey: keys.products.all }),
      ]);
    },
  });
}

/** `POST /purchases/:id/payments` : le reste dû de l'achat et la dette du fournisseur diminuent. */
export function usePayPurchase(
  purchaseId: string,
): UseMutationResult<PurchaseDetail, Error, { montant: number; moyen: PaymentMethod }> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { montant: number; moyen: PaymentMethod }) =>
      api.post(`/purchases/${purchaseId}/payments`, payload, purchaseDetailSchema),
    onSuccess: async (detail) => {
      queryClient.setQueryData(keys.purchases.detail(purchaseId), detail);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.purchases.all }),
        queryClient.invalidateQueries({ queryKey: keys.suppliers.all }),
      ]);
    },
  });
}
