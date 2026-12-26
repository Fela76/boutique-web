import * as z from "zod";
import { field } from "@/lib/validation";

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
  telephone: 24,
  email: 120,
  rccm: 40,
  nif: 40,
  messageRecu: 200,
  identifiant: { min: 3, max: 32 },
  motDePasse: { min: 1, max: 128 },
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

/** Les valeurs d'origine d'un formulaire : un champ non modifié n'est jamais refusé. */
type Initial<K extends string> = Record<K, string>;
const keep = (initial: string, schema: z.ZodType<string, string>) =>
  field.orUnchanged(initial, schema);

/** Ma boutique : le nom est la seule information obligatoire. Mêmes règles que l'API (`boutique.dto.ts`). */
export function makeShopFormSchema(initial: Initial<keyof ShopFormShape>) {
  return z.object({
    nom: keep(initial.nom, field.commercialName()),
    slogan: keep(initial.slogan, field.freeText(LIMITS.slogan)),
    adresse: keep(initial.adresse, field.freeText(500)),
    quartier: keep(initial.quartier, field.freeText(LIMITS.quartier)),
    ville: keep(initial.ville, field.freeText(LIMITS.ville)),
    telephone: keep(initial.telephone, field.phone()),
    telephone2: keep(initial.telephone2, field.phone()),
    whatsapp: keep(initial.whatsapp, field.phone()),
    email: keep(initial.email, field.email()),
    rccm: keep(initial.rccm, field.legalId()),
    nif: keep(initial.nif, field.legalId()),
  });
}
type ShopFormShape = {
  nom: string;
  slogan: string;
  adresse: string;
  quartier: string;
  ville: string;
  telephone: string;
  telephone2: string;
  whatsapp: string;
  email: string;
  rccm: string;
  nif: string;
};
export type ShopForm = ShopFormShape;

export const receiptFormSchema = z.object({
  recuAfficheLogo: z.boolean(),
  recuAfficheAdresse: z.boolean(),
  recuAfficheTelephones: z.boolean(),
  recuAfficheLegal: z.boolean(),
  recuAfficheQr: z.boolean(),
  recuLargeurMm: z.union([z.literal(58), z.literal(80)]),
  messageRecu: field.freeText(LIMITS.messageRecu, true),
});
export type ReceiptForm = z.infer<typeof receiptFormSchema>;

export const paymentsFormSchema = z.object({
  moyensPaiement: z.array(z.enum(PAYMENT_METHOD_VALUES)).min(1),
  numeroMarchand: field.phone(),
});
export type PaymentsForm = z.infer<typeof paymentsFormSchema>;

export function makeProfileFormSchema(initial: ProfileForm) {
  return z.object({
    nom: keep(initial.nom, field.personName()),
    telephone: keep(initial.telephone, field.phone()),
  });
}
export type ProfileForm = {
  nom: string;
  telephone: string;
};

export const identifiantFormSchema = z.object({
  identifiant: field.identifiant(),
  motDePasse: field.loginPassword(),
});
export type IdentifiantForm = z.infer<typeof identifiantFormSchema>;
