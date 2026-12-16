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
import { saveOrQueue, updateOperation } from "@/lib/offline/save-or-queue";
import { sendOrQueue } from "@/lib/offline/send-or-queue";
import { MIN_PHONE_DIGITS, phoneDigits } from "../lib/supplier-form";
import type { SuppliersApiQuery } from "../lib/suppliers-query";
import {
  supplierPurchaseSchema,
  supplierSchema,
  suppliersSummarySchema,
  type Supplier,
  type SupplierPayload,
  type SupplierPurchase,
  type SuppliersSummary,
} from "./schemas";

const PAGE_SIZE = 20;

/** `GET /suppliers` : pages de 20, la suivante s'ajoute avec « Voir plus ». */
export function useSuppliers(
  query: SuppliersApiQuery,
): UseInfiniteQueryResult<InfiniteData<Page<Supplier>>> {
  return useInfiniteQuery({
    queryKey: keys.suppliers.list(query),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.getPage("/suppliers", supplierSchema, {
        ...query,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
}

/** `GET /purchases?supplierId=` : les achats récents de ce fournisseur, pour sa fiche. */
export function useSupplierPurchases(id: string): UseQueryResult<Page<SupplierPurchase>> {
  return useQuery({
    queryKey: keys.suppliers.purchases(id),
    queryFn: () =>
      api.getPage("/purchases", supplierPurchaseSchema, {
        supplierId: id,
        page: 1,
        limit: 10,
      }),
  });
}

/** `GET /suppliers/summary` : le total dû à tous les fournisseurs. */
export function useSuppliersSummary(): UseQueryResult<SuppliersSummary> {
  return useQuery({
    queryKey: keys.suppliers.summary(),
    queryFn: () => api.get("/suppliers/summary", suppliersSummarySchema),
  });
}

/** `GET /suppliers/:id`. */
export function useSupplier(id: string | undefined): UseQueryResult<Supplier> {
  return useQuery({
    queryKey: keys.suppliers.detail(id ?? ""),
    queryFn: () => api.get(`/suppliers/${id ?? ""}`, supplierSchema),
    enabled: id !== undefined,
  });
}

/**
 * Les fiches qui portent déjà ce numéro (quel que soit son format), pour prévenir d'un
 * doublon. Un doublon ne bloque rien (FRN-01). Rien n'est demandé tant que le
 * numéro est trop court pour être comparé.
 */
export function usePhoneMatches(phone: string): UseQueryResult<Supplier[]> {
  const digits = phoneDigits(phone);
  return useQuery({
    queryKey: keys.suppliers.phone(digits),
    queryFn: async () =>
      (await api.getPage("/suppliers", supplierSchema, { search: digits, limit: 5 }))
        .items,
    enabled: digits.length >= MIN_PHONE_DIGITS,
  });
}

function emptySupplier(id: string): Supplier {
  return {
    id,
    nom: "",
    contact: null,
    telephone: null,
    quartier: null,
    adresse: null,
    email: null,
    actif: true,
    dette: 0,
    achats: 0,
    createdAt: new Date().toISOString(),
    enAttente: true,
  };
}

function defined(payload: SupplierPayload): Partial<Supplier> {
  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined),
  );
}

function useInvalidateSuppliers(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.suppliers.all });
}

/** `POST /suppliers`. */
export function useCreateSupplier(): UseMutationResult<Supplier, Error, SupplierPayload> {
  const invalidate = useInvalidateSuppliers();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (payload: SupplierPayload) => {
      const id = crypto.randomUUID();
      return saveOrQueue<Supplier>({
        author: user,
        direct: () =>
          api.post("/suppliers", { ...payload, id }, supplierSchema, {
            timeoutMs: 15_000,
          }),
        operation: () => ({ type: "supplier.create", entityId: id, payload }),
        local: () => ({ ...emptySupplier(id), ...defined(payload) }),
      });
    },
    onSuccess: invalidate,
  });
}

/** `PATCH /suppliers/:id` : modifier la fiche, ou la désactiver (`actif: false`). */
export function useUpdateSupplier(): UseMutationResult<
  Supplier,
  Error,
  { id: string; payload: SupplierPayload }
> {
  const invalidate = useInvalidateSuppliers();
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: SupplierPayload }) => {
      const before = queryClient.getQueryData<Supplier>(keys.suppliers.detail(id));
      return saveOrQueue<Supplier>({
        author: user,
        direct: () =>
          api.patch(`/suppliers/${id}`, payload, supplierSchema, { timeoutMs: 15_000 }),
        operation: () => updateOperation("supplier.update", id, payload, before),
        local: () => ({ ...(before ?? emptySupplier(id)), ...defined(payload) }),
      });
    },
    onSuccess: invalidate,
  });
}

/** `POST /suppliers/:id/payments` : payer un fournisseur, réparti sur ses achats les plus anciens. */
export function usePaySupplier(
  supplierId: string,
): UseMutationResult<
  { queued: boolean },
  Error,
  { montant: number; moyen: "ESPECES" | "ORANGE_MONEY" | "MTN_MOMO" }
> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (payload: {
      montant: number;
      moyen: "ESPECES" | "ORANGE_MONEY" | "MTN_MOMO";
    }) => sendOrQueue({ type: "supplier.payment", entityId: supplierId, payload }, user),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.suppliers.all }),
        queryClient.invalidateQueries({ queryKey: keys.purchases.all }),
      ]);
    },
  });
}
