import * as z from "zod";

/** Les moyens de paiement que la boutique peut accepter. */
export const PAYMENT_METHOD_VALUES = ["ESPECES", "ORANGE_MONEY", "MTN_MOMO"] as const;
export type PaymentMethodValue = (typeof PAYMENT_METHOD_VALUES)[number];

/** Largeurs de ticket imprimables (le PDF reste en A4). */
export const RECEIPT_WIDTHS = [58, 80] as const;
export type ReceiptWidth = (typeof RECEIPT_WIDTHS)[number];

/**
 * Mêmes limites que l'API (`boutique/dto/boutique.dto.ts`, `auth/dto/profile.dto.ts`) : un champ
 * accepté ici l'est aussi par le serveur.
 */
export const LIMITS = {
  nom: { min: 2, max: 80 },
  slogan: 120,
  adresse: 200,
  quartier: 80,
  ville: 80,
  telephone: 30,
  email: 120,
  rccm: 40,
  nif: 40,
  messageRecu: 200,
  identifiant: { min: 3, max: 64 },
  motDePasse: { min: 6, max: 128 },
} as const;

/** `GET /boutique` : la fiche, le reçu et les moyens de paiement (le vendeur n'a ni e-mail ni RCCM/NIF cachés). */
export const boutiqueSchema = z.object({
  id: z.string(),
  nom: z.string(),
  slogan: z.string().nullable(),
  adresse: z.string().nullable(),
  quartier: z.string().nullable(),
  ville: z.string().nullable(),
  telephone: z.string().nullable(),
  telephone2: z.string().nullable(),
  whatsapp: z.string().nullable(),
  email: z.string().nullable(),
  rccm: z.string().nullable(),
  nif: z.string().nullable(),
  logoUrl: z.string().nullable(),
  plafondRemisePct: z.number(),
  recuAfficheLogo: z.boolean(),
  recuAfficheAdresse: z.boolean(),
  recuAfficheTelephones: z.boolean(),
  recuAfficheLegal: z.boolean(),
  recuAfficheQr: z.boolean(),
  recuLargeurMm: z.number(),
  messageRecu: z.string().nullable(),
  moyensPaiement: z.array(z.enum(PAYMENT_METHOD_VALUES)),
  numeroMarchand: z.string().nullable(),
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

/** `GET /auth/me/appareils` : mes sessions ouvertes. */
export const mySessionSchema = z.object({
  id: z.string(),
  appareil: z.string().nullable(),
  dernierUsageAt: z.string(),
  creeeLe: z.string(),
  courant: z.boolean(),
});
export type MySession = z.infer<typeof mySessionSchema>;

const optionalText = (max: number) => z.string().trim().max(max);

/** Ma boutique : le nom est la seule information obligatoire. */
export const shopFormSchema = z.object({
  nom: z.string().trim().min(LIMITS.nom.min).max(LIMITS.nom.max),
  slogan: optionalText(LIMITS.slogan),
  adresse: optionalText(LIMITS.adresse),
  quartier: optionalText(LIMITS.quartier),
  ville: optionalText(LIMITS.ville),
  telephone: optionalText(LIMITS.telephone),
  telephone2: optionalText(LIMITS.telephone),
  whatsapp: optionalText(LIMITS.telephone),
  email: z.union([z.literal(""), z.string().trim().max(LIMITS.email).pipe(z.email())]),
  rccm: optionalText(LIMITS.rccm),
  nif: optionalText(LIMITS.nif),
});
export type ShopForm = z.infer<typeof shopFormSchema>;

export const receiptFormSchema = z.object({
  recuAfficheLogo: z.boolean(),
  recuAfficheAdresse: z.boolean(),
  recuAfficheTelephones: z.boolean(),
  recuAfficheLegal: z.boolean(),
  recuAfficheQr: z.boolean(),
  recuLargeurMm: z.union([z.literal(58), z.literal(80)]),
  messageRecu: optionalText(LIMITS.messageRecu),
});
export type ReceiptForm = z.infer<typeof receiptFormSchema>;

export const paymentsFormSchema = z.object({
  moyensPaiement: z.array(z.enum(PAYMENT_METHOD_VALUES)).min(1),
  numeroMarchand: optionalText(LIMITS.telephone),
});
export type PaymentsForm = z.infer<typeof paymentsFormSchema>;

export const profileFormSchema = z.object({
  nom: z.string().trim().min(LIMITS.nom.min).max(LIMITS.nom.max),
  telephone: optionalText(LIMITS.telephone),
});
export type ProfileForm = z.infer<typeof profileFormSchema>;

export const identifiantFormSchema = z.object({
  identifiant: z.string().trim().min(LIMITS.identifiant.min).max(LIMITS.identifiant.max),
  motDePasse: z.string().min(LIMITS.motDePasse.min).max(LIMITS.motDePasse.max),
});
export type IdentifiantForm = z.infer<typeof identifiantFormSchema>;
