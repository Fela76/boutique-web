"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { getDb } from "@/lib/offline/db";
import { assertBarcodeFree, saveOrQueue } from "@/lib/offline/save-or-queue";
import {
  quickAddResultSchema,
  type QuickAddResult,
  type QuickCreatePayload,
  type QuickStockPayload,
} from "./schemas";

const TIMEOUT = { timeoutMs: 15_000 };

/** Tout ce qui a bougé : produits, stock et accueil se relisent. */
function useRefresh(): () => Promise<unknown> {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.products.all }),
      queryClient.invalidateQueries({ queryKey: keys.stock.all }),
      queryClient.invalidateQueries({ queryKey: keys.quickAdd.all }),
    ]);
}

/**
 * « Ajouter un produit » : la fiche et son stock de départ en un seul geste. Sans Internet, le tout
 * attend sur l'appareil : le produit se vend tout de suite, il part avec le prochain envoi.
 */
export function useQuickCreateProduct(): UseMutationResult<
  QuickAddResult,
  Error,
  QuickCreatePayload
> {
  const refresh = useRefresh();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (payload: QuickCreatePayload) => {
      const id = crypto.randomUUID();
      return saveOrQueue({
        author: user,
        direct: () =>
          api.post(
            "/quick-add/products",
            { ...payload, id },
            quickAddResultSchema,
            TIMEOUT,
          ),
        check: () => assertBarcodeFree(payload.codeBarres),
        operation: () => ({
          type: "product.quick-create",
          entityId: id,
          payload: { ...payload, ignorerDoublon: true },
        }),
        local: () => ({
          productId: id,
          nom: payload.nom,
          unite: "",
          stock: payload.quantite,
          mouvementId: null,
          achatId: null,
          coutConnu: (payload.prixAchat ?? 0) > 0,
          aCompleter: true,
          enAttente: true,
        }),
      });
    },
    onSuccess: refresh,
  });
}

/**
 * « Ajouter du stock » : la quantité entre en stock. `quantiteBase` est ce que l'appareil ajoute à
 * son stock en attendant (5 cartons de 12 = 60) ; il est calculé par l'écran, qui connaît le carton.
 */
export function useQuickAddStock(): UseMutationResult<
  QuickAddResult,
  Error,
  { payload: QuickStockPayload; quantiteBase: number }
> {
  const refresh = useRefresh();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: ({ payload, quantiteBase }) => {
      const id = crypto.randomUUID();
      return saveOrQueue({
        author: user,
        direct: () =>
          api.post("/quick-add/stock", { ...payload, id }, quickAddResultSchema, TIMEOUT),
        operation: () => ({
          type: "stock.quick-add",
          entityId: payload.productId,
          payload,
          local: { productId: payload.productId, quantiteBase },
        }),
        local: () => ({
          productId: payload.productId,
          nom: "",
          unite: "",
          stock: 0,
          mouvementId: null,
          achatId: null,
          coutConnu: payload.prixUnitaire !== undefined,
          aCompleter: payload.prixUnitaire === undefined,
          enAttente: true,
        }),
      }).then(async (result) => {
        if (result.enAttente !== true) return result;
        const row = await getDb().stock.get(payload.productId);
        return { ...result, stock: row?.quantite ?? 0 };
      });
    },
    onSuccess: refresh,
  });
}
