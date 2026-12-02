import * as z from "zod";

export const MOVEMENT_TYPES = [
  "VENTE",
  "ANNULATION_VENTE",
  "RECEPTION",
  "SORTIE",
  "CORRECTION",
  "INVENTAIRE",
  "ANNULATION_MOUVEMENT",
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const STOCK_REASONS = [
  "PRODUIT_ENDOMMAGE",
  "DATE_DEPASSEE",
  "PRODUIT_MANQUANT",
  "CONSOMMATION_BOUTIQUE",
  "RETOUR_FOURNISSEUR",
  "ERREUR_SAISIE",
  "COMPTAGE",
  "AUTRE",
] as const;
export type StockReason = (typeof STOCK_REASONS)[number];

/** Champs affichés d'un mouvement de stock ; tout autre champ renvoyé est ignoré. */
export const movementSchema = z.object({
  id: z.string(),
  type: z.enum(MOVEMENT_TYPES),
  quantite: z.number(),
  stockAvant: z.number(),
  stockApres: z.number(),
  coutUnitaire: z.number(),
  valeur: z.number(),
  motif: z.enum(STOCK_REASONS).nullable(),
  precision: z.string().nullable(),
  refType: z.string().nullable(),
  refId: z.string().nullable(),
  annuleMouvementId: z.string().nullable(),
  annuleParId: z.string().nullable(),
  annulable: z.boolean(),
  produit: z.object({
    id: z.string(),
    nom: z.string(),
    unite: z.string(),
    decimale: z.boolean(),
  }),
  utilisateur: z.object({ id: z.string(), nom: z.string() }),
  appareil: z.object({ id: z.string(), nom: z.string() }).nullable(),
  occurredAt: z.string(),
});
export type Movement = z.infer<typeof movementSchema>;

/** Les comptes proposés dans le filtre « Utilisateur ». */
export const stockUserSchema = z.object({ id: z.string(), nom: z.string() });
export type StockUser = z.infer<typeof stockUserSchema>;

/** Motifs d'une sortie hors vente (RG-24), dans l'ordre du design. */
export const EXIT_REASONS = [
  "PRODUIT_ENDOMMAGE",
  "DATE_DEPASSEE",
  "PRODUIT_MANQUANT",
  "CONSOMMATION_BOUTIQUE",
  "RETOUR_FOURNISSEUR",
  "AUTRE",
] as const satisfies readonly StockReason[];
export type ExitReason = (typeof EXIT_REASONS)[number];

/** Un produit proposé dans la sortie : son unité, son stock et (admin) son coût. */
export const productChoiceSchema = z.object({
  id: z.string(),
  nom: z.string(),
  unite: z.object({ id: z.string(), nom: z.string(), decimale: z.boolean() }),
  stock: z.number(),
  // Absents sans `products.read-cost` : jamais à zéro.
  prixAchat: z.number().optional(),
  coutRevient: z.number().optional(),
});
export type ProductChoice = z.infer<typeof productChoiceSchema>;

export interface ExitPayload {
  productId: string;
  quantite: number;
  motif: ExitReason;
  precision?: string;
}
