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
import { useCurrentUser } from "@/lib/auth/use-current-user";
import {
  fromServerOrDevice,
  localChoice,
  localChoices,
  localPackagings,
} from "@/lib/offline/local-products";
import { saveOrQueue } from "@/lib/offline/save-or-queue";
import { sendOrQueue } from "@/lib/offline/send-or-queue";
import { localPurchase, type PurchaseContext } from "../lib/local-purchase";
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

const today = (): string => new Date().toISOString().slice(0, 10);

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

/**
 * `POST /purchases` : le stock n'augmente qu'à la réception, mais la dette du fournisseur change.
 * L'achat et ses lignes reçoivent leur identifiant ici : sans réseau, l'achat est mis en file et
 * peut déjà être ouvert, payé et réceptionné.
 */
export function useCreatePurchase(): UseMutationResult<
  { id: string },
  Error,
  { payload: PurchasePayload; context: PurchaseContext }
> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: async ({ payload, context }) => {
      const id = crypto.randomUUID();
      const body = {
        ...payload,
        id,
        lignes: payload.lignes.map((line) => ({ ...line, id: crypto.randomUUID() })),
      };
      await saveOrQueue<unknown>({
        author: user,
        direct: () =>
          api.post("/purchases", body, purchaseDetailSchema, { timeoutMs: 15_000 }),
        operation: () => ({
          type: "purchase.create",
          entityId: id,
          payload: body,
          local: { detail: localPurchase(body, context, user?.nom ?? "") },
        }),
        local: () => null,
      });
      return { id };
    },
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

/** `PUT /purchases/:id` : corriger un achat pas encore reçu (en ligne seulement). */
export function useUpdatePurchase(
  id: string,
): UseMutationResult<
  PurchaseDetail,
  Error,
  Omit<PurchasePayload, "paiement" | "reception">
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.put(`/purchases/${id}`, payload, purchaseDetailSchema),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.purchases.all }),
        queryClient.invalidateQueries({ queryKey: keys.suppliers.all }),
      ]);
    },
  });
}

/** Les produits actifs qui correspondent à la recherche (20 au plus), pour les ajouter à l'achat. */
export function useProductsToBuy(search: string): UseQueryResult<PurchasableProduct[]> {
  const text = search.trim();
  return useQuery({
    queryKey: keys.purchases.products({ search: text }),
    queryFn: () =>
      fromServerOrDevice<PurchasableProduct[]>(
        async () =>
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
        () => localChoices(text, PAGE_SIZE),
      ),
  });
}

/** Les conditionnements actifs d'un produit : « Carton (24) », « Pack (6) ». */
export async function fetchPackagings(productId: string): Promise<PackagingChoice[]> {
  return fromServerOrDevice<PackagingChoice[]>(
    () =>
      api.get(
        `/products/${productId}/packagings`,
        z.array(packagingChoiceSchema.extend({ actif: z.boolean().optional() })),
      ),
    () => localPackagings(productId),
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
    fromServerOrDevice<PurchasableProduct>(
      () => api.get(`/products/${productId}`, purchasableProductSchema),
      () => localChoice(productId),
    ),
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
): UseMutationResult<{ queued: boolean }, Error, ReceptionPayload> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (payload: ReceptionPayload) => {
      const known = queryClient.getQueryData<PurchaseDetail>(
        keys.purchases.detail(purchaseId),
      );
      const lignes = payload.lignes.flatMap((line) => {
        const item = known?.lignes.find((l) => l.id === line.purchaseItemId);
        return item === undefined ? [] : [{ ...line, productId: item.productId }];
      });
      return sendOrQueue(
        {
          type: "purchase.receive",
          entityId: purchaseId,
          payload: { ...payload, date: payload.date ?? today() },
          local: { lignes },
        },
        user,
      );
    },
    onSuccess: async () => {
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
): UseMutationResult<
  { queued: boolean },
  Error,
  { montant: number; moyen: PaymentMethod }
> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (payload: { montant: number; moyen: PaymentMethod }) => {
      const known = queryClient.getQueryData<PurchaseDetail>(
        keys.purchases.detail(purchaseId),
      );
      return sendOrQueue(
        {
          type: "purchase.payment",
          entityId: purchaseId,
          payload,
          local: { supplierId: known?.fournisseur?.id ?? null },
        },
        user,
      );
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.purchases.all }),
        queryClient.invalidateQueries({ queryKey: keys.suppliers.all }),
      ]);
    },
  });
}
