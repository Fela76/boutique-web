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
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { saveOrQueue } from "@/lib/offline/save-or-queue";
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

/** Ce qu'un recomptage change au stock de l'appareil ; les autres choix attendent le serveur. */
function recountDelta(anomaly: Anomaly, payload: ResolvePayload) {
  if (payload.action !== "CORRIGER_STOCK") return [];
  const product = anomaly.produits.find((p) => p.productId === payload.productId);
  return product === undefined
    ? []
    : [
        {
          productId: product.productId,
          quantite: payload.quantiteComptee - product.stock,
        },
      ];
}

/** `POST /anomalies/:id/resolve` : accepter, recompter un produit, ou annuler la vente. */
export function useResolveAnomaly(
  anomaly: Anomaly,
): UseMutationResult<Anomaly, Error, ResolvePayload> {
  const queryClient = useQueryClient();
  const author = useCurrentUser().data;
  return useMutation({
    mutationFn: (payload: ResolvePayload) =>
      saveOrQueue<Anomaly>({
        author,
        direct: () =>
          api.post(`/anomalies/${anomaly.id}/resolve`, payload, anomalySchema, {
            timeoutMs: 15_000,
          }),
        operation: () => ({
          type: "anomaly.resolve",
          entityId: anomaly.id,
          payload,
          local: { stock: recountDelta(anomaly, payload) },
        }),
        local: () => ({ ...anomaly, resolu: true, resoluLe: new Date().toISOString() }),
      }),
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
