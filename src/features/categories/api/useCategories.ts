"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import {
  assertNameFree,
  saveOrQueue,
  updateOperation,
} from "@/lib/offline/save-or-queue";
import {
  categoryListSchema,
  categorySchema,
  type Category,
  type CategoryChanges,
  type CategoryForm,
} from "./schemas";

/** `GET /categories` : toutes les catégories, actives ou non, avec leur nombre de produits. */
export function useCategories(): UseQueryResult<Category[]> {
  return useQuery({
    queryKey: keys.categories.list(),
    queryFn: () => api.get("/categories", categoryListSchema),
  });
}

const TIMEOUT = { timeoutMs: 15_000 };

export function useCreateCategory(): UseMutationResult<Category, Error, CategoryForm> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (form: CategoryForm) => {
      const id = crypto.randomUUID();
      return saveOrQueue<Category>({
        author: user,
        direct: () => api.post("/categories", { ...form, id }, categorySchema, TIMEOUT),
        check: () => assertNameFree("categories", form.nom),
        operation: () => ({ type: "category.create", entityId: id, payload: form }),
        local: () => ({ id, nom: form.nom, actif: true, produits: 0 }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.categories.all }),
  });
}

export function useUpdateCategory(): UseMutationResult<
  Category,
  Error,
  { id: string; changes: CategoryChanges }
> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: CategoryChanges }) => {
      const before = queryClient
        .getQueryData<Category[]>(keys.categories.list())
        ?.find((category) => category.id === id);
      return saveOrQueue<Category>({
        author: user,
        direct: () => api.patch(`/categories/${id}`, changes, categorySchema, TIMEOUT),
        check: () => assertNameFree("categories", changes.nom, id),
        operation: () => updateOperation("category.update", id, changes, before),
        local: () => ({ id, nom: "", actif: true, produits: 0, ...before, ...changes }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.categories.all }),
  });
}
