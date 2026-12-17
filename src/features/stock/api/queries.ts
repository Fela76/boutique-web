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
import { useCurrentUser } from "@/lib/auth/use-current-user";
import {
  fromServerOrDevice,
  localChoice,
  localChoices,
} from "@/lib/offline/local-products";
import { saveOrQueue } from "@/lib/offline/save-or-queue";
import { localExit } from "../lib/local-exit";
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
  { movement: Movement; motif: string }
> {
  const queryClient = useQueryClient();
  const author = useCurrentUser().data;
  return useMutation({
    // Sans Internet, le stock de l'appareil bouge tout de suite et l'annulation part plus tard.
    mutationFn: ({ movement, motif }: { movement: Movement; motif: string }) =>
      saveOrQueue<Movement>({
        author,
        direct: () =>
          api.post(`/stock/movements/${movement.id}/reverse`, { motif }, movementSchema, {
            timeoutMs: 15_000,
          }),
        operation: () => ({
          type: "stock.reverse",
          entityId: movement.id,
          payload: { motif },
          local: {
            stock: [
              {
                productId: movement.produit.id,
                quantite: movement.stockAvant - movement.stockApres,
              },
            ],
          },
        }),
        local: () => ({ ...movement, annulable: false, enAttente: true }),
      }),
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
    queryFn: () =>
      fromServerOrDevice<ProductChoice[]>(
        async () =>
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
        () => localChoices(text, PAGE_SIZE),
      ),
  });
}

/** Le produit annoncé dans l'adresse (`?produit=`), avec son stock à jour. */
export function useProductChoice(id: string | null): UseQueryResult<ProductChoice> {
  return useQuery({
    queryKey: keys.stock.product(id ?? ""),
    queryFn: () =>
      fromServerOrDevice<ProductChoice>(
        () => api.get(`/products/${id ?? ""}`, productChoiceSchema),
        () => localChoice(id ?? ""),
      ),
    enabled: id !== null,
  });
}

/**
 * `POST /stock/exits` : une sortie hors vente, qui devient un mouvement. L'identifiant est créé ici :
 * sans réseau, la sortie est mise en file et ne sera jamais comptée deux fois.
 */
export function useCreateExit(): UseMutationResult<
  { id: string },
  Error,
  { payload: ExitPayload; product: ProductChoice }
> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: async ({ payload, product }) => {
      const id = crypto.randomUUID();
      await saveOrQueue<unknown>({
        author: user,
        direct: () =>
          api.post("/stock/exits", { ...payload, id }, movementSchema, {
            timeoutMs: 15_000,
          }),
        operation: () => ({
          type: "stock.exit",
          entityId: payload.productId,
          payload: { ...payload, id },
          local: { movement: localExit(id, payload, product, user) },
        }),
        local: () => null,
      });
      return { id };
    },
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
