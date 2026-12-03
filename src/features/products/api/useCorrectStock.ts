"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import * as z from "zod";
import { api } from "@/lib/api/client";
import { isOfflineError } from "@/lib/api/errors";
import { keys } from "@/lib/api/query-keys";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { getDb } from "@/lib/offline/db";
import { queueStockCorrection } from "@/lib/offline/offline-ops";

export const CORRECTION_REASONS = [
  "PRODUIT_ENDOMMAGE",
  "DATE_DEPASSEE",
  "PRODUIT_MANQUANT",
  "ERREUR_SAISIE",
  "COMPTAGE",
  "AUTRE",
] as const;
export type CorrectionReason = (typeof CORRECTION_REASONS)[number];

export interface CorrectionPayload {
  productId: string;
  quantiteComptee: number;
  motif: CorrectionReason;
  precision?: string;
}

/** Réponse de `POST /stock/corrections` : l'écart, et le mouvement créé (aucun si le comptage égale le stock). */
const correctionSchema = z.object({
  ecart: z.number(),
  valeurEcart: z.number(),
  mouvement: z.object({ id: z.string() }).nullable(),
});
export type CorrectionResult = z.infer<typeof correctionSchema>;

/** Corriger le stock depuis la fiche produit (STK-02) : la correction devient un mouvement. */
export function useCorrectStock(): UseMutationResult<
  CorrectionResult,
  Error,
  CorrectionPayload
> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: async (payload: CorrectionPayload) => {
      try {
        return await api.post("/stock/corrections", payload, correctionSchema);
      } catch (error) {
        // Sans réseau, la correction est gardée sur l'appareil et part au retour d'Internet (SYN-15).
        if (!isOfflineError(error) || user === undefined) throw error;
        const { ecart } = await queueStockCorrection(getDb(), {
          ...payload,
          actor: { userId: user.id, deviceId: user.deviceId },
        });
        return { ecart, valeurEcart: 0, mouvement: null };
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.products.all }),
        queryClient.invalidateQueries({ queryKey: keys.stock.all }),
      ]);
    },
  });
}
