import * as z from "zod";

/** Champs affichés d'un fournisseur ; tout autre champ renvoyé est ignoré. */
export const supplierSchema = z.object({
  id: z.string(),
  nom: z.string(),
  contact: z.string().nullable(),
  telephone: z.string().nullable(),
  quartier: z.string().nullable(),
  adresse: z.string().nullable(),
  email: z.string().nullable(),
  actif: z.boolean(),
  /** Ce qu'on lui doit, GNF ; jamais négatif. */
  dette: z.number(),
  achats: z.number(),
  createdAt: z.string(),
  /** Sa dette tient compte d'achats ou de paiements pas encore envoyés. */
  enAttente: z.boolean().optional(),
});
export type Supplier = z.infer<typeof supplierSchema>;

/** `POST /suppliers/:id/payments` : le fournisseur à jour, et sur quels achats le paiement est tombé. */
export const supplierPaymentResultSchema = z.object({
  fournisseur: supplierSchema,
  repartition: z.array(
    z.object({
      purchaseId: z.string().nullable(),
      numero: z.string().nullable(),
      montant: z.number(),
    }),
  ),
});
export type SupplierPaymentResult = z.infer<typeof supplierPaymentResultSchema>;

/** `GET /suppliers/summary` : le total dû à tous les fournisseurs. */
export const suppliersSummarySchema = z.object({
  totalDette: z.number(),
  avecDette: z.number(),
});
export type SuppliersSummary = z.infer<typeof suppliersSummarySchema>;

/** Corps de `POST /suppliers` et `PATCH /suppliers/:id`. */
export interface SupplierPayload {
  nom?: string;
  contact?: string | null;
  telephone?: string | null;
  quartier?: string | null;
  adresse?: string | null;
  email?: string | null;
  actif?: boolean;
}

/** Un achat de ce fournisseur, tel que la fiche l'affiche (`GET /purchases?supplierId=`). */
export const supplierPurchaseSchema = z.object({
  id: z.string(),
  numero: z.string(),
  date: z.string(),
  totalMarchandise: z.number(),
  resteDu: z.number(),
  statutPaiement: z.enum(["PAYE", "PARTIEL", "NON_PAYE"]),
  statutReception: z.enum(["EN_ATTENTE", "PARTIEL", "RECU"]),
  produits: z.number(),
});
export type SupplierPurchase = z.infer<typeof supplierPurchaseSchema>;
