import * as z from "zod";

/** `GET /boutique` : la fiche de la boutique et le plafond de remise du vendeur (RG-04). */
export const boutiqueSchema = z.object({
  id: z.string(),
  nom: z.string(),
  adresse: z.string().nullable(),
  telephone: z.string().nullable(),
  logoUrl: z.string().nullable(),
  plafondRemisePct: z.number(),
});
export type Boutique = z.infer<typeof boutiqueSchema>;

/** `GET /devices` : les appareils autorisés à vendre. */
export const deviceSchema = z.object({
  id: z.string(),
  code: z.string(),
  nom: z.string(),
  actif: z.boolean(),
  dernierSyncAt: z.string().nullable(),
});
export type Device = z.infer<typeof deviceSchema>;
