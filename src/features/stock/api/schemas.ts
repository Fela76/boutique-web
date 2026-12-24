import * as z from "zod";

export const MOVEMENT_TYPES = [
  "VENTE",
  "ANNULATION_VENTE",
  "RECEPTION",
  "ENTREE",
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
  "STOCK_DE_DEPART",
  "ARRIVAGE",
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
  /** Fait sur l'appareil, pas encore reçu par le serveur. */
  enAttente: z.boolean().optional(),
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

export const STOCK_STATES = ["NORMAL", "FAIBLE", "EPUISE", "NEGATIF"] as const;
export type StockState = (typeof STOCK_STATES)[number];

const unitSchema = z.object({ id: z.string(), nom: z.string(), decimale: z.boolean() });

/** Une ligne de `GET /stock` : un produit actif et son stock. */
export const stockItemSchema = z.object({
  productId: z.string(),
  nom: z.string(),
  imageUrl: z.string().nullable().optional(),
  unite: unitSchema,
  categorie: z.object({ id: z.string(), nom: z.string() }).nullable(),
  fournisseurId: z.string().nullable(),
  stock: z.number(),
  seuilAlerte: z.number(),
  etat: z.enum(STOCK_STATES),
  bientotPerime: z.boolean(),
  datePeremption: z.string().nullable(),
  valeur: z.number(),
  conditionnements: z.array(
    z.object({ id: z.string(), nom: z.string(), quantiteBase: z.number() }),
  ),
});
export type StockItem = z.infer<typeof stockItemSchema>;

/** `GET /stock/summary` : valeur totale, par catégorie, produits par état. */
export const stockSummarySchema = z.object({
  valeurTotale: z.number(),
  produits: z.number(),
  etats: z.object({
    normal: z.number(),
    faible: z.number(),
    epuise: z.number(),
    negatif: z.number(),
  }),
  bientotPerimes: z.number(),
  aCommander: z.number(),
  parCategorie: z.array(
    z.object({
      categoryId: z.string().nullable(),
      nom: z.string(),
      produits: z.number(),
      valeur: z.number(),
    }),
  ),
});
export type StockSummary = z.infer<typeof stockSummarySchema>;

const reorderLineSchema = z.object({
  productId: z.string(),
  nom: z.string(),
  imageUrl: z.string().nullable().optional(),
  categorie: z.object({ id: z.string(), nom: z.string() }).nullable().optional(),
  unite: unitSchema,
  stock: z.number(),
  seuilAlerte: z.number(),
  etat: z.enum(STOCK_STATES),
  proposition: z.object({
    quantite: z.number(),
    conditionnement: z
      .object({ id: z.string(), nom: z.string(), quantiteBase: z.number() })
      .nullable(),
    quantiteBase: z.number(),
  }),
  cout: z.number().nullable(),
});
export type ReorderLine = z.infer<typeof reorderLineSchema>;

/** `GET /stock/reorder` : les produits à commander, groupés par fournisseur principal. */
export const reorderSchema = z.object({
  produits: z.number(),
  total: z.number(),
  groupes: z.array(
    z.object({
      fournisseurId: z.string().nullable(),
      fournisseur: z.string().nullable(),
      produits: z.number(),
      total: z.number(),
      lignes: z.array(reorderLineSchema),
    }),
  ),
});
export type Reorder = z.infer<typeof reorderSchema>;
