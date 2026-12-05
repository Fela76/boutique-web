import * as z from "zod";
import { productChoiceSchema } from "./schemas";

export const INVENTORY_STATUSES = ["EN_COURS", "VALIDE", "ABANDONNE"] as const;
export type InventoryStatus = (typeof INVENTORY_STATUSES)[number];

/** Une session dans l'historique : numéro, état, produits comptés, écarts une fois validée. */
export const inventorySummarySchema = z.object({
  id: z.string(),
  numero: z.string(),
  statut: z.enum(INVENTORY_STATUSES),
  note: z.string().nullable(),
  creePar: z.string(),
  validePar: z.string().nullable(),
  produits: z.number(),
  ecarts: z.number().nullable(),
  valeurEcart: z.number().nullable(),
  createdAt: z.string(),
  valideLe: z.string().nullable(),
});
export type InventorySummary = z.infer<typeof inventorySummarySchema>;

/** Une ligne : ce qui a été compté, le stock attendu, l'écart en unités et en GNF. */
export const inventoryLineSchema = z.object({
  productId: z.string(),
  nom: z.string(),
  imageUrl: z.string().nullable().optional(),
  categorie: z.object({ id: z.string(), nom: z.string() }).nullable().optional(),
  unite: z.string(),
  decimale: z.boolean(),
  quantiteTheorique: z.number(),
  quantiteComptee: z.number(),
  ecart: z.number(),
  valeurEcart: z.number(),
});
export type InventoryLine = z.infer<typeof inventoryLineSchema>;

export const inventoryDetailSchema = inventorySummarySchema.extend({
  lignes: z.array(inventoryLineSchema),
  nbEcarts: z.number(),
  totalEcart: z.number(),
});
export type InventoryDetail = z.infer<typeof inventoryDetailSchema>;

/** `GET /products/by-barcode/:code` : le produit, même quand c'est le code de son carton. */
export const barcodeResultSchema = z.object({ produit: productChoiceSchema });
