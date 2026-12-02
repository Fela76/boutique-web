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
});
export type Supplier = z.infer<typeof supplierSchema>;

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
