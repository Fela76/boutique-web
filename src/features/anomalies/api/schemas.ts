import * as z from "zod";

export const anomalySchema = z.object({
  id: z.string(),
  type: z.string(),
  message: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  resolu: z.boolean(),
  resoluLe: z.string().nullable(),
  createdAt: z.string(),
  vente: z
    .object({
      id: z.string(),
      numero: z.string(),
      statut: z.enum(["VALIDEE", "ANNULEE"]),
      total: z.number(),
      vendeur: z.string(),
      client: z.string().nullable(),
      occurredAt: z.string(),
    })
    .nullable(),
  produits: z.array(
    z.object({ productId: z.string(), nom: z.string(), stock: z.number() }),
  ),
});
export type Anomaly = z.infer<typeof anomalySchema>;

export const anomaliesSummarySchema = z.object({ aVerifier: z.number() });
export type AnomaliesSummary = z.infer<typeof anomaliesSummarySchema>;

/** Corps de `POST /anomalies/:id/resolve`. */
export type ResolvePayload =
  | { action: "ACCEPTER" }
  | { action: "CORRIGER_STOCK"; productId: string; quantiteComptee: number }
  | { action: "ANNULER_VENTE"; note?: string };
