import * as z from "zod";

/** Champs affichés d'un client ; tout autre champ renvoyé est ignoré. */
export const customerSchema = z.object({
  id: z.string(),
  nom: z.string(),
  telephone: z.string().nullable(),
  quartier: z.string().nullable(),
  adresse: z.string().nullable(),
  observations: z.string().nullable(),
  actif: z.boolean(),
  /** Ce qu'il doit, GNF ; jamais négatif. */
  dette: z.number(),
  ventes: z.number(),
  createdAt: z.string(),
  /** Posé sur l'appareil : quelque chose pour ce client n'est pas encore envoyé. */
  enAttente: z.boolean().optional(),
});
export type Customer = z.infer<typeof customerSchema>;

const methodSchema = z.enum(["ESPECES", "ORANGE_MONEY", "MTN_MOMO"]);

const paymentSchema = z.object({
  id: z.string(),
  montant: z.number(),
  moyen: methodSchema,
  reference: z.string().nullable(),
  occurredAt: z.string(),
  enAttente: z.boolean().optional(),
});
export type CustomerPayment = z.infer<typeof paymentSchema>;

/** `GET /customers/:id` : la fiche, avec ses ventes récentes et ses remboursements. */
export const customerDetailSchema = customerSchema.extend({
  ventesRecentes: z.array(
    z.object({
      id: z.string(),
      numero: z.string(),
      statut: z.enum(["VALIDEE", "ANNULEE"]),
      total: z.number(),
      resteDu: z.number(),
      occurredAt: z.string(),
    }),
  ),
  paiements: z.array(paymentSchema),
});
export type CustomerDetail = z.infer<typeof customerDetailSchema>;

/** `POST /customers/:id/payments` : le client à jour et le remboursement enregistré. */
export const customerPaymentResultSchema = z.object({
  client: customerSchema,
  paiement: paymentSchema,
});
export type CustomerPaymentResult = z.infer<typeof customerPaymentResultSchema>;

/** `GET /customers/summary` : le total dû par tous les clients. */
export const customersSummarySchema = z.object({
  totalDette: z.number(),
  avecDette: z.number(),
});
export type CustomersSummary = z.infer<typeof customersSummarySchema>;

/** Corps de `POST /customers` et `PATCH /customers/:id`. */
export interface CustomerPayload {
  nom?: string;
  telephone?: string | null;
  quartier?: string | null;
  adresse?: string | null;
  observations?: string | null;
  actif?: boolean;
}
