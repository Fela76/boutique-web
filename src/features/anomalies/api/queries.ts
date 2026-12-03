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
import { keys } from "@/lib/api/query-keys";
import {
  anomaliesSummarySchema,
  anomalySchema,
  type AnomaliesSummary,
  type Anomaly,
  type ResolvePayload,
} from "./schemas";

const PAGE_SIZE = 20;

/** `GET /anomalies` : à vérifier (`resolu: false`) ou déjà traitées, 20 par page. */
export function useAnomalies(
  resolu: boolean,
): UseInfiniteQueryResult<InfiniteData<Page<Anomaly>>> {
  return useInfiniteQuery({
    queryKey: keys.anomalies.list({ resolu }),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.getPage("/anomalies", anomalySchema, {
        resolu,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
}

/** `GET /anomalies/summary` : combien de ventes sont à vérifier. */
export function useAnomaliesSummary(): UseQueryResult<AnomaliesSummary> {
  return useQuery({
    queryKey: keys.anomalies.summary(),
    queryFn: () => api.get("/anomalies/summary", anomaliesSummarySchema),
  });
}

/** `POST /anomalies/:id/resolve` : accepter, recompter un produit, ou annuler la vente. */
export function useResolveAnomaly(
  id: string,
): UseMutationResult<Anomaly, Error, ResolvePayload> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ResolvePayload) =>
      api.post(`/anomalies/${id}/resolve`, payload, anomalySchema),
    onSuccess: async () => {
      // Recompter ou annuler change le stock et les ventes : leurs écrans se relisent.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.anomalies.all }),
        queryClient.invalidateQueries({ queryKey: keys.sales.all }),
        queryClient.invalidateQueries({ queryKey: keys.stock.all }),
      ]);
    },
  });
}
