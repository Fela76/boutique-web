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

export function useCreateCategory(): UseMutationResult<Category, Error, CategoryForm> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (form: CategoryForm) => api.post("/categories", form, categorySchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.categories.all }),
  });
}

export function useUpdateCategory(): UseMutationResult<
  Category,
  Error,
  { id: string; changes: CategoryChanges }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: CategoryChanges }) =>
      api.patch(`/categories/${id}`, changes, categorySchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.categories.all }),
  });
}
