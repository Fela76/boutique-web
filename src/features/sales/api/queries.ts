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
import {
  saleListItemSchema,
  saleSchema,
  salesSummarySchema,
  type Sale,
  type SaleListItem,
  type SalesApiQuery,
  type SalesSummary,
} from "./schemas";

const PAGE_SIZE = 20;

const sellerSchema = z.object({ id: z.string(), nom: z.string() });

/** `GET /sales` : les ventes de la période, 20 par page ; la suivante s'ajoute avec « Voir plus ». */
export function useSales(
  query: SalesApiQuery,
): UseInfiniteQueryResult<InfiniteData<Page<SaleListItem>>> {
  return useInfiniteQuery({
    queryKey: keys.sales.list(query),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.getPage("/sales", saleListItemSchema, {
        ...query,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
}

/** `GET /sales/summary` : mêmes filtres que la liste. */
export function useSalesSummary(query: SalesApiQuery): UseQueryResult<SalesSummary> {
  return useQuery({
    queryKey: keys.sales.summary(query),
    queryFn: () => api.get("/sales/summary", salesSummarySchema, query),
  });
}

/** `GET /sales/:id`. */
export function useSale(id: string): UseQueryResult<Sale> {
  return useQuery({
    queryKey: keys.sales.detail(id),
    queryFn: () => api.get(`/sales/${id}`, saleSchema),
    retry: false,
  });
}

/** `POST /sales/:id/cancel` : annuler la vente avec un motif (admin, RG-11). */
export function useCancelSale(
  id: string,
): UseMutationResult<Sale, Error, { motif: string }> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { motif: string }) =>
      api.post(`/sales/${id}/cancel`, payload, saleSchema),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.sales.all });
      // Le stock a changé : les écrans de stock et de produits se relisent.
      await queryClient.invalidateQueries({ queryKey: keys.stock.all });
    },
  });
}

/** Les vendeurs proposés dans le filtre de l'historique (admin). */
export function useSellerChoices(): UseQueryResult<{ id: string; nom: string }[]> {
  return useQuery({
    queryKey: keys.sales.sellers(),
    queryFn: async () =>
      (await api.getPage("/users", sellerSchema, { limit: 100 })).items,
    staleTime: 10 * 60 * 1000,
  });
}
