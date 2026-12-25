import * as z from "zod";

/** `GET /reports/dashboard` : l'essentiel du jour (RAP-01). */
export const dashboardSchema = z.object({
  date: z.string(),
  ventes: z.object({ nombre: z.number(), total: z.number(), credit: z.number() }),
  encaisse: z.number(),
  remboursements: z.number(),
  beneficeEstime: z.number(),
  /** Part des ventes dont le coût est connu ; absent : toutes. */
  beneficeSurPct: z.number().optional(),
  depenses: z.number(),
  aSurveiller: z.object({
    stockFaible: z.number(),
    epuises: z.number(),
    bientotPerimes: z.number(),
    ventesAVerifier: z.number(),
  }),
  dernieresVentes: z.array(
    z.object({
      id: z.string(),
      numero: z.string(),
      statut: z.enum(["VALIDEE", "ANNULEE"]),
      total: z.number(),
      occurredAt: z.string(),
      clientNom: z.string().nullable().optional(),
      moyen: z.enum(["ESPECES", "ORANGE_MONEY", "MTN_MOMO"]).nullable().optional(),
    }),
  ),
});
export type Dashboard = z.infer<typeof dashboardSchema>;
