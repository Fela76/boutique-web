import * as z from "zod";

export const PAYMENT_STATUSES = ["PAYE", "PARTIEL", "NON_PAYE"] as const;
export const RECEPTION_STATUSES = ["EN_ATTENTE", "PARTIEL", "RECU"] as const;
export const PAYMENT_METHODS = ["ESPECES", "ORANGE_MONEY", "MTN_MOMO"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const purchaseBase = {
  id: z.string(),
  numero: z.string(),
  date: z.string(),
  fournisseur: z.object({ id: z.string(), nom: z.string() }).nullable(),
  fournisseurLibre: z.string().nullable(),
  totalMarchandise: z.number(),
  paye: z.number(),
  resteDu: z.number(),
  statutPaiement: z.enum(PAYMENT_STATUSES),
  statutReception: z.enum(RECEPTION_STATUSES),
  produits: z.number(),
  createdAt: z.string(),
  /** Fait ou touché sur l'appareil, pas encore reçu par le serveur. */
  enAttente: z.boolean().optional(),
};

/** Un achat dans la liste : ce qui est dû, payé, reçu. */
export const purchaseSummarySchema = z.object(purchaseBase);
export type PurchaseSummary = z.infer<typeof purchaseSummarySchema>;

export const purchaseLineSchema = z.object({
  id: z.string(),
  productId: z.string(),
  nom: z.string(),
  unite: z.string(),
  conditionnement: z.string().nullable(),
  nbConditionnements: z.number(),
  quantiteBaseParCond: z.number(),
  quantite: z.number(),
  quantiteRecue: z.number(),
  coutTotal: z.number(),
  coutUnitaire: z.number(),
});
export type PurchaseLine = z.infer<typeof purchaseLineSchema>;

export const purchaseDetailSchema = z.object({
  ...purchaseBase,
  notes: z.string().nullable(),
  creePar: z.string(),
  lignes: z.array(purchaseLineSchema),
  receptions: z.array(
    z.object({
      id: z.string(),
      date: z.string(),
      frais: z.number(),
      lignes: z.array(
        z.object({
          productId: z.string(),
          nom: z.string(),
          quantite: z.number(),
          datePeremption: z.string().nullable(),
          coutRevientUnitaire: z.number(),
        }),
      ),
    }),
  ),
  paiements: z.array(
    z.object({
      id: z.string(),
      montant: z.number(),
      moyen: z.enum(PAYMENT_METHODS),
      occurredAt: z.string(),
    }),
  ),
});
export type PurchaseDetail = z.infer<typeof purchaseDetailSchema>;

/** Un produit à acheter : son unité et son coût connu (admin) pour préremplir le prix. */
export const purchasableProductSchema = z.object({
  id: z.string(),
  nom: z.string(),
  unite: z.object({ id: z.string(), nom: z.string(), decimale: z.boolean() }),
  stock: z.number(),
  // Absents sans `products.read-cost` : jamais à zéro.
  prixAchat: z.number().optional(),
  coutRevient: z.number().optional(),
});
export type PurchasableProduct = z.infer<typeof purchasableProductSchema>;

export const packagingChoiceSchema = z.object({
  id: z.string(),
  nom: z.string(),
  quantiteBase: z.number(),
});
export type PackagingChoice = z.infer<typeof packagingChoiceSchema>;

export const supplierChoiceSchema = z.object({
  id: z.string(),
  nom: z.string(),
  actif: z.boolean(),
});
export type SupplierChoice = z.infer<typeof supplierChoiceSchema>;

/** Corps de `POST /purchases`. */
export interface PurchasePayload {
  id?: string;
  date?: string;
  supplierId?: string;
  fournisseurLibre?: string;
  notes?: string;
  lignes: {
    id?: string;
    productId: string;
    packagingId: string | null;
    nbConditionnements: number;
    coutConditionnement: number;
    datePeremption?: string;
  }[];
  paiement?: { montant: number; moyen: PaymentMethod };
  /** Présent : la marchandise est déjà là. */
  reception?: { frais?: number };
}
