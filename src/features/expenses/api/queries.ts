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
import { isOfflineError } from "@/lib/api/errors";
import { keys } from "@/lib/api/query-keys";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { getDb } from "@/lib/offline/db";
import { enqueue } from "@/lib/offline/outbox";
import { saveOrQueue, updateOperation } from "@/lib/offline/save-or-queue";
import {
  expenseCategorySchema,
  expenseSchema,
  expensesSummarySchema,
  type Expense,
  type ExpenseCategory,
  type ExpensePayload,
  type ExpensesApiQuery,
  type ExpensesSummary,
} from "./schemas";

const PAGE_SIZE = 20;

/** `GET /expenses` : pages de 20, la suivante s'ajoute avec « Voir plus ». */
export function useExpenses(
  query: ExpensesApiQuery,
): UseInfiniteQueryResult<InfiniteData<Page<Expense>>> {
  return useInfiniteQuery({
    queryKey: keys.expenses.list(query),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.getPage("/expenses", expenseSchema, {
        ...query,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
}

/** `GET /expenses/summary` : total des dépenses actives et par catégorie, mêmes filtres que la liste. */
export function useExpensesSummary(
  query: ExpensesApiQuery,
): UseQueryResult<ExpensesSummary> {
  return useQuery({
    queryKey: keys.expenses.summary(query),
    queryFn: () => api.get("/expenses/summary", expensesSummarySchema, query),
  });
}

/** `GET /expenses/:id`. */
export function useExpense(id: string | undefined): UseQueryResult<Expense> {
  return useQuery({
    queryKey: keys.expenses.detail(id ?? ""),
    queryFn: () => api.get(`/expenses/${id ?? ""}`, expenseSchema),
    enabled: id !== undefined,
  });
}

/** `GET /expense-categories` : toutes, actives ou non, avec leur nombre de dépenses. */
export function useExpenseCategories(): UseQueryResult<ExpenseCategory[]> {
  return useQuery({
    queryKey: keys.expenses.categories(),
    queryFn: () => api.get("/expense-categories", z.array(expenseCategorySchema)),
  });
}

function useInvalidate(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.expenses.all });
}

/** Le résultat d'une saisie : la dépense, ou « gardée sur l'appareil » quand il n'y a pas de réseau. */
export type CreatedExpense = { expense: Expense } | { queued: true };

/**
 * `POST /expenses`. L'`id` est créé ici : sans réseau, la saisie est mise en file (`expense.create`) et
 * part au retour d'Internet, sans jamais être comptée deux fois (SYN-15).
 */
export function useCreateExpense(): UseMutationResult<
  CreatedExpense,
  Error,
  ExpensePayload
> {
  const invalidate = useInvalidate();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: async (payload: ExpensePayload): Promise<CreatedExpense> => {
      const id = payload.id ?? crypto.randomUUID();
      try {
        return {
          expense: await api.post("/expenses", { ...payload, id }, expenseSchema, {
            timeoutMs: 15_000,
          }),
        };
      } catch (error) {
        if (!isOfflineError(error) || user === undefined) throw error;
        await enqueue(getDb(), {
          type: "expense.create",
          entityId: id,
          userId: user.id,
          deviceId: user.deviceId ?? "navigateur",
          payload: { ...payload, id },
        });
        return { queued: true };
      }
    },
    onSuccess: invalidate,
  });
}

/** `PATCH /expenses/:id`. */
export function useUpdateExpense(): UseMutationResult<
  Expense,
  Error,
  { id: string; payload: ExpensePayload }
> {
  const invalidate = useInvalidate();
  const queryClient = useQueryClient();
  const author = useCurrentUser().data;
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ExpensePayload }) => {
      const direct = () =>
        api.patch(`/expenses/${id}`, payload, expenseSchema, { timeoutMs: 15_000 });
      const before = queryClient.getQueryData<Expense>(keys.expenses.detail(id));
      if (before === undefined) return direct();
      return saveOrQueue<Expense>({
        author,
        direct,
        operation: () => {
          const op = updateOperation("expense.update", id, payload, before);
          return op === null ? null : { ...op, local: { avant: before } };
        },
        local: () => expenseSchema.parse({ ...before, ...payload, id, enAttente: true }),
      });
    },
    onSuccess: invalidate,
  });
}

/** `POST /expenses/:id/cancel` : annuler avec un motif ; la dépense reste visible, marquée annulée. */
export function useCancelExpense(
  id: string,
): UseMutationResult<Expense, Error, { motif: string }> {
  const invalidate = useInvalidate();
  const queryClient = useQueryClient();
  const author = useCurrentUser().data;
  return useMutation({
    mutationFn: (payload: { motif: string }) => {
      const direct = () =>
        api.post(`/expenses/${id}/cancel`, payload, expenseSchema, {
          timeoutMs: 15_000,
        });
      const before = queryClient.getQueryData<Expense>(keys.expenses.detail(id));
      if (before === undefined) return direct();
      return saveOrQueue<Expense>({
        author,
        direct,
        operation: () => ({
          type: "expense.cancel",
          entityId: id,
          payload,
          local: { avant: before },
        }),
        local: () => ({
          ...before,
          annulation: {
            le: new Date().toISOString(),
            motif: payload.motif,
            par: author?.nom ?? "",
          },
          enAttente: true,
        }),
      });
    },
    onSuccess: invalidate,
  });
}

export function useCreateExpenseCategory(): UseMutationResult<
  ExpenseCategory,
  Error,
  { nom: string }
> {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (form: { nom: string }) =>
      api.post("/expense-categories", form, expenseCategorySchema),
    onSuccess: invalidate,
  });
}

export function useUpdateExpenseCategory(): UseMutationResult<
  ExpenseCategory,
  Error,
  { id: string; changes: { nom?: string; actif?: boolean } }
> {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({
      id,
      changes,
    }: {
      id: string;
      changes: { nom?: string; actif?: boolean };
    }) => api.patch(`/expense-categories/${id}`, changes, expenseCategorySchema),
    onSuccess: invalidate,
  });
}
