"use client";

import { useQuery } from "@tanstack/react-query";
import * as z from "zod";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";

const boutiqueSchema = z.object({
  nom: z.string(),
  adresse: z.string().nullable(),
  telephone: z.string().nullable(),
});

export type BoutiqueInfo = z.infer<typeof boutiqueSchema>;

/** Nom, adresse et téléphone imprimés en tête du reçu (CPT-01). Absents hors ligne : le reçu s'imprime quand même. */
export function useBoutiqueInfo(): BoutiqueInfo | undefined {
  return useQuery({
    queryKey: keys.boutique.current(),
    queryFn: () => api.get("/boutique", boutiqueSchema),
    staleTime: 10 * 60 * 1000,
    retry: false,
  }).data;
}
