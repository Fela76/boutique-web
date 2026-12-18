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
import { isOfflineError } from "@/lib/api/errors";
import { keys } from "@/lib/api/query-keys";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { getDb } from "@/lib/offline/db";
import { queueCustomerPayment } from "@/lib/offline/offline-ops";
import { saveOrQueue, updateOperation } from "@/lib/offline/save-or-queue";
import { MIN_PHONE_DIGITS, phoneDigits } from "../lib/customer-form";
import type { CustomersApiQuery } from "../lib/customers-query";
import {
  customerDetailSchema,
  customerPaymentResultSchema,
  customerSchema,
  customersSummarySchema,
  type Customer,
  type CustomerDetail,
  type CustomerPayload,
  type CustomerPaymentResult,
  type CustomersSummary,
} from "./schemas";

const PAGE_SIZE = 20;

/** `GET /customers` : pages de 20, la suivante s'ajoute avec « Voir plus ». */
export function useCustomers(
  query: CustomersApiQuery,
): UseInfiniteQueryResult<InfiniteData<Page<Customer>>> {
  return useInfiniteQuery({
    queryKey: keys.customers.list(query),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.getPage("/customers", customerSchema, {
        ...query,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
}

/** `GET /customers/summary` : le total dû à tous les clients. */
export function useCustomersSummary(): UseQueryResult<CustomersSummary> {
  return useQuery({
    queryKey: keys.customers.summary(),
    queryFn: () => api.get("/customers/summary", customersSummarySchema),
  });
}

/** `GET /customers/:id`. */
export function useCustomer(id: string | undefined): UseQueryResult<CustomerDetail> {
  return useQuery({
    queryKey: keys.customers.detail(id ?? ""),
    queryFn: () => api.get(`/customers/${id ?? ""}`, customerDetailSchema),
    enabled: id !== undefined,
  });
}

/**
 * Les fiches qui portent déjà ce numéro (quel que soit son format), pour prévenir d'un
 * doublon. Un doublon ne bloque rien (FRN-01). Rien n'est demandé tant que le
 * numéro est trop court pour être comparé.
 */
export function usePhoneMatches(phone: string): UseQueryResult<Customer[]> {
  const digits = phoneDigits(phone);
  return useQuery({
    queryKey: keys.customers.phone(digits),
    queryFn: async () =>
      (await api.getPage("/customers", customerSchema, { search: digits, limit: 5 }))
        .items,
    enabled: digits.length >= MIN_PHONE_DIGITS,
  });
}

function emptyCustomer(id: string): Customer {
  return {
    id,
    nom: "",
    telephone: null,
    quartier: null,
    adresse: null,
    observations: null,
    actif: true,
    dette: 0,
    ventes: 0,
    createdAt: new Date().toISOString(),
    enAttente: true,
  };
}

function defined(payload: CustomerPayload): Partial<Customer> {
  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined),
  );
}

/** L'encaissement choisit le client dans la copie de l'appareil : elle suit tout de suite. */
async function rememberOnDevice(customer: Customer): Promise<Customer> {
  try {
    const { id, nom, telephone } = customer;
    await getDb().customers.put({ id, nom, telephone });
  } catch {
    // Pas de stockage : la prochaine synchronisation l'apportera.
  }
  return customer;
}

function useInvalidateCustomers(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.customers.all });
}

/** `POST /customers`. */
export function useCreateCustomer(): UseMutationResult<Customer, Error, CustomerPayload> {
  const invalidate = useInvalidateCustomers();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (payload: CustomerPayload) => {
      const id = crypto.randomUUID();
      return saveOrQueue<Customer>({
        author: user,
        direct: async () =>
          rememberOnDevice(
            await api.post("/customers", { ...payload, id }, customerSchema, {
              timeoutMs: 15_000,
            }),
          ),
        operation: () => ({ type: "customer.create", entityId: id, payload }),
        local: () => ({ ...emptyCustomer(id), ...defined(payload) }),
      });
    },
    onSuccess: invalidate,
  });
}

/** `PATCH /customers/:id` : modifier la fiche, ou la désactiver (`actif: false`). */
export function useUpdateCustomer(): UseMutationResult<
  Customer,
  Error,
  { id: string; payload: CustomerPayload }
> {
  const invalidate = useInvalidateCustomers();
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CustomerPayload }) => {
      const before = queryClient.getQueryData<Customer>(keys.customers.detail(id));
      return saveOrQueue<Customer>({
        author: user,
        direct: async () =>
          rememberOnDevice(
            await api.patch(`/customers/${id}`, payload, customerSchema, {
              timeoutMs: 15_000,
            }),
          ),
        operation: () => updateOperation("customer.update", id, payload, before),
        local: () => ({ ...(before ?? emptyCustomer(id)), ...defined(payload) }),
      });
    },
    onSuccess: invalidate,
  });
}

/**
 * `POST /customers/:id/payments` : un remboursement de dette (RG-19). L'`id` est créé par l'écran :
 * renvoyer la même demande ne l'enregistre pas deux fois.
 */
export function usePayCustomer(
  customerId: string,
): UseMutationResult<
  CustomerPaymentResult,
  Error,
  { id: string; montant: number; moyen: "ESPECES" | "ORANGE_MONEY" | "MTN_MOMO" }
> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: async (payload: {
      id: string;
      montant: number;
      moyen: "ESPECES" | "ORANGE_MONEY" | "MTN_MOMO";
    }) => {
      try {
        return await api.post(
          `/customers/${customerId}/payments`,
          payload,
          customerPaymentResultSchema,
          { timeoutMs: 15_000 },
        );
      } catch (error) {
        // Sans réseau, le remboursement est toujours accepté et part au retour d'Internet (SYN-12).
        const cached = queryClient.getQueryData<CustomerDetail>(
          keys.customers.detail(customerId),
        );
        if (!isOfflineError(error) || user === undefined || cached === undefined)
          throw error;
        const now = new Date();
        await queueCustomerPayment(getDb(), {
          customerId,
          ...payload,
          actor: { userId: user.id, deviceId: user.deviceId },
          now,
        });
        return {
          client: { ...cached, dette: Math.max(0, cached.dette - payload.montant) },
          paiement: {
            id: payload.id,
            montant: payload.montant,
            moyen: payload.moyen,
            reference: null,
            occurredAt: now.toISOString(),
          },
        };
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.customers.all });
    },
  });
}
