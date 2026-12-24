import * as z from "zod";

/** Ce que l'API répond après « Ajouter un produit » ou « Ajouter du stock ». */
export const quickAddResultSchema = z.object({
  productId: z.string(),
  nom: z.string(),
  unite: z.string(),
  stock: z.number(),
  mouvementId: z.string().nullable(),
  achatId: z.string().nullable(),
  coutConnu: z.boolean(),
  aCompleter: z.boolean(),
  /** Posé sur l'appareil : l'ajout attend le retour d'Internet. */
  enAttente: z.boolean().optional(),
});
export type QuickAddResult = z.infer<typeof quickAddResultSchema>;

/** Corps de `POST /quick-add/products`. Un vendeur n'envoie jamais de prix. */
export interface QuickCreatePayload {
  nom: string;
  unitId: string;
  /** Combien il y en a en boutique, dans l'unité du produit. */
  quantite: number;
  prixVente?: number | null;
  prixAchat?: number;
  seuilAlerte?: number;
  categoryId?: string | null;
  codeBarres?: string | null;
  imageUrl?: string | null;
  datePeremption?: string | null;
  /** Créer même si un produit porte déjà ce nom. */
  ignorerDoublon?: boolean;
}

/** Corps de `POST /quick-add/stock`. */
export interface QuickStockPayload {
  productId: string;
  quantite: number;
  packagingId?: string | null;
  prixUnitaire?: number;
  supplierId?: string;
}

/** Un produit à compléter, comme `GET /quick-add/to-complete` le renvoie. */
export const toCompleteItemSchema = z.object({
  id: z.string(),
  nom: z.string(),
  imageUrl: z.string().nullable(),
  unite: z.string(),
  stock: z.number(),
  seuilAlerte: z.number(),
  raisons: z.array(
    z.enum(["SANS_PRIX_ACHAT", "SANS_SEUIL", "AJOUT_PAR_VENDEUR", "ARRIVAGE_A_VERIFIER"]),
  ),
  ajoutePar: z.string().nullable(),
  ajouteLe: z.string().nullable(),
});
export type ToCompleteItem = z.infer<typeof toCompleteItemSchema>;
