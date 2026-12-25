"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import * as z from "zod";
import { api, type Page } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { toCompleteItemSchema, type ToCompleteItem } from "./schemas";

export type ToCompleteReason = ToCompleteItem["raisons"][number];

/** `GET /quick-add/to-complete` : les produits à regarder, les plus récents d'abord. */
export function useToComplete(
  raison: ToCompleteReason | undefined,
  enabled = true,
): UseQueryResult<Page<ToCompleteItem>> {
  const filters = { raison: raison ?? "", limit: 50 };
  return useQuery({
    queryKey: keys.quickAdd.toComplete(filters),
    enabled,
    queryFn: () => api.getPage("/quick-add/to-complete", toCompleteItemSchema, filters),
  });
}

/** Combien de produits sont à compléter (pour l'Accueil) : une page d'un seul produit suffit. */
export function useToCompleteCount(enabled: boolean): UseQueryResult<number> {
  const filters = { raison: "", limit: 1 };
  return useQuery({
    queryKey: keys.quickAdd.toComplete(filters),
    enabled,
    queryFn: async () =>
      (await api.getPage("/quick-add/to-complete", toCompleteItemSchema, filters)).meta
        .total,
  });
}

/** « C'est bon » : le produit sort de la liste sans rien changer à sa fiche. */
export function useMarkSeen(): UseMutationResult<unknown, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post(`/quick-add/to-complete/${id}/seen`, {}, z.object({ id: z.string() })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.quickAdd.all }),
  });
}

const settingsSchema = z.object({ seuilParDefaut: z.number() });

/** Le « seuil proposé par défaut » des produits ajoutés sans seuil. */
export function useDefaultThreshold(): UseQueryResult<number> {
  return useQuery({
    queryKey: keys.quickAdd.settings(),
    queryFn: async () =>
      (await api.get("/quick-add/settings", settingsSchema)).seuilParDefaut,
  });
}

export function useUpdateDefaultThreshold(): UseMutationResult<number, Error, number> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (value: number) =>
      (await api.patch("/quick-add/settings", { seuilParDefaut: value }, settingsSchema))
        .seuilParDefaut,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: keys.quickAdd.settings() }),
  });
}
