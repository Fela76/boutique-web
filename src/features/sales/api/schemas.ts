import * as z from "zod";

const methodSchema = z.enum(["ESPECES", "ORANGE_MONEY", "MTN_MOMO"]);
const statusSchema = z.enum(["VALIDEE", "ANNULEE"]);

/** Une ligne de `GET /sales` : ce qu'il faut pour reconnaître une vente. */
export const saleListItemSchema = z.object({
  id: z.string(),
  numero: z.string(),
  statut: statusSchema,
  occurredAt: z.string(),
  vendeur: z.string(),
  client: z.string().nullable(),
  articles: z.number(),
  total: z.number(),
  montantRegle: z.number(),
  resteDu: z.number(),
  rembourse: z.number().optional(),
  resteActuel: z.number().optional(),
});
export type SaleListItem = z.infer<typeof saleListItemSchema>;

/** `GET /sales/summary` : les chiffres des ventes validées (RG-10 : hors annulées). */
export const salesSummarySchema = z.object({
  nombre: z.number(),
  total: z.number(),
  encaisse: z.number(),
  credit: z.number(),
  remises: z.number(),
});
export type SalesSummary = z.infer<typeof salesSummarySchema>;

/** `GET /sales/:id` et `POST /sales/:id/cancel`. */
export const saleSchema = z.object({
  id: z.string(),
  numero: z.string(),
  statut: statusSchema,
  occurredAt: z.string(),
  vendeur: z.string(),
  client: z.object({ id: z.string(), nom: z.string() }).nullable(),
  lignes: z.array(
    z.object({
      productId: z.string(),
      nom: z.string(),
      libelle: z.string(),
      quantiteSaisie: z.number(),
      quantite: z.number(),
      prixUnitaire: z.number(),
      totalLigne: z.number(),
      /** Absent ou `null` : vente d'avant les tarifs. */
      tarif: z.enum(["DETAIL", "GROS"]).nullish(),
    }),
  ),
  paiements: z.array(z.object({ moyen: methodSchema, montant: z.number() })),
  sousTotal: z.number(),
  remise: z.number(),
  total: z.number(),
  montantRegle: z.number(),
  monnaieRendue: z.number(),
  resteDu: z.number(),
  rembourse: z.number().optional(),
  resteActuel: z.number().optional(),
  remboursements: z
    .array(z.object({ le: z.string(), montant: z.number(), moyen: methodSchema }))
    .optional(),
  annulation: z.object({ le: z.string(), motif: z.string(), par: z.string() }).nullable(),
});
export type Sale = z.infer<typeof saleSchema>;

/** Les filtres de la liste : période, recherche, produit scanné, statut. */
export type SalesApiQuery = {
  from: string;
  to: string;
  search?: string;
  productId?: string;
  statut?: string;
};
