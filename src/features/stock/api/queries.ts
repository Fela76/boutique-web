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
import type { MovementsApiQuery } from "../lib/movements-query";
import type { StockApiQuery } from "../lib/stock-list-query";
import {
  movementSchema,
  productChoiceSchema,
  reorderSchema,
  stockItemSchema,
  stockSummarySchema,
  stockUserSchema,
  type ExitPayload,
  type Movement,
  type ProductChoice,
  type Reorder,
  type StockItem,
  type StockSummary,
  type StockUser,
} from "./schemas";

const PAGE_SIZE = 20;

/** `GET /stock/movements` : pages de 20, la suivante s'ajoute avec « Voir plus ». */
export function useMovements(
  query: MovementsApiQuery,
): UseInfiniteQueryResult<InfiniteData<Page<Movement>>> {
  return useInfiniteQuery({
    queryKey: keys.stock.movements(query),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.getPage("/stock/movements", movementSchema, {
        ...query,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
}

/** `GET /stock/movements/:id`. */
export function useMovement(id: string): UseQueryResult<Movement> {
  return useQuery({
    queryKey: keys.stock.movement(id),
    queryFn: () => api.get(`/stock/movements/${id}`, movementSchema),
  });
}

/** Les comptes pour le filtre « Utilisateur » (`GET /users`, 100 au plus). */
export function useMovementUsers(): UseQueryResult<StockUser[]> {
  return useQuery({
    queryKey: keys.stock.users(),
    queryFn: async () =>
      (await api.getPage("/users", stockUserSchema, { page: 1, limit: 100 })).items,
  });
}

/** `POST /stock/movements/:id/reverse` : crée le mouvement inverse, rien n'est supprimé (RG-25). */
export function useReverseMovement(): UseMutationResult<
  Movement,
  Error,
  { id: string; motif: string }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, motif }: { id: string; motif: string }) =>
      api.post(`/stock/movements/${id}/reverse`, { motif }, movementSchema),
    // Le stock des produits a changé : on recharge aussi leurs listes et fiches.
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.stock.all }),
        queryClient.invalidateQueries({ queryKey: keys.products.all }),
      ]);
    },
  });
}

/** Les produits actifs qui correspondent à la recherche (20 au plus), pour choisir celui qui sort. */
export function useProductChoices(search: string): UseQueryResult<ProductChoice[]> {
  const text = search.trim();
  return useQuery({
    queryKey: keys.stock.products({ search: text }),
    queryFn: async () =>
      (
        await api.getPage("/products", productChoiceSchema, {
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

/** Le produit annoncé dans l'adresse (`?produit=`), avec son stock à jour. */
export function useProductChoice(id: string | null): UseQueryResult<ProductChoice> {
  return useQuery({
    queryKey: keys.stock.product(id ?? ""),
    queryFn: () => api.get(`/products/${id ?? ""}`, productChoiceSchema),
    enabled: id !== null,
  });
}

/** `POST /stock/exits` : une sortie hors vente, qui devient un mouvement. */
export function useCreateExit(): UseMutationResult<Movement, Error, ExitPayload> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ExitPayload) =>
      api.post("/stock/exits", payload, movementSchema),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.stock.all }),
        queryClient.invalidateQueries({ queryKey: keys.products.all }),
      ]);
    },
  });
}

/** `GET /stock/summary` : valeur du stock, par catégorie, produits à commander et bientôt périmés. */
export function useStockSummary(): UseQueryResult<StockSummary> {
  return useQuery({
    queryKey: keys.stock.summary(),
    queryFn: () => api.get("/stock/summary", stockSummarySchema),
  });
}

/** `GET /stock` : pages de 20, la suivante s'ajoute avec « Voir plus ». */
export function useStockList(
  query: StockApiQuery,
): UseInfiniteQueryResult<InfiniteData<Page<StockItem>>> {
  return useInfiniteQuery({
    queryKey: keys.stock.list(query),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.getPage("/stock", stockItemSchema, {
        ...query,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
}

/** `GET /stock/reorder` : ce qu'il faut commander, groupé par fournisseur principal. */
export function useReorder(search: string): UseQueryResult<Reorder> {
  const text = search.trim();
  return useQuery({
    queryKey: keys.stock.reorder({ search: text }),
    queryFn: () =>
      api.get(
        "/stock/reorder",
        reorderSchema,
        text.length >= 2 ? { search: text } : undefined,
      ),
  });
}
