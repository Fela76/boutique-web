import * as z from "zod";

export const STOCK_STATES = ["NORMAL", "FAIBLE", "EPUISE", "NEGATIF"] as const;
export type StockState = (typeof STOCK_STATES)[number];

/** Champs affichés d'un produit ; tout autre champ renvoyé est ignoré. */
export const productSchema = z.object({
  id: z.string(),
  nom: z.string(),
  unite: z.object({ id: z.string(), nom: z.string(), decimale: z.boolean() }),
  categorie: z.object({ id: z.string(), nom: z.string() }).nullable(),
  fournisseurId: z.string().nullable(),
  prixVente: z.number().nullable(),
  prixMin: z.number().nullable().default(null),
  prixGros: z.number().nullable().default(null),
  prixMinGros: z.number().nullable().default(null),
  // Absents sans la permission `products.read-cost` : jamais à zéro.
  prixAchat: z.number().optional(),
  coutRevient: z.number().optional(),
  seuilAlerte: z.number(),
  datePeremption: z.string().nullable(),
  codeBarres: z.string().nullable(),
  imageUrl: z.string().nullable().optional(),
  codeInterne: z.boolean(),
  actif: z.boolean(),
  stock: z.number(),
  etatStock: z.enum(STOCK_STATES),
  createdAt: z.string(),
  /** Posé sur l'appareil : la fiche n'est pas encore envoyée. */
  enAttente: z.boolean().optional(),
});
export type Product = z.infer<typeof productSchema>;

export const packagingSchema = z.object({
  id: z.string(),
  nom: z.string(),
  quantiteBase: z.number(),
  prixVente: z.number().nullable(),
  prixMin: z.number().nullable().default(null),
  prixGros: z.number().nullable().default(null),
  prixMinGros: z.number().nullable().default(null),
  prixParUnite: z.number().nullable(),
  codeBarres: z.string().nullable(),
});
export type Packaging = z.infer<typeof packagingSchema>;
export const packagingListSchema = z.array(packagingSchema);

export const unitSchema = z.object({
  id: z.string(),
  code: z.string(),
  nom: z.string(),
  decimale: z.boolean(),
  actif: z.boolean(),
});
export type Unit = z.infer<typeof unitSchema>;
export const unitListSchema = z.array(unitSchema);

export const categorySchema = z.object({
  id: z.string(),
  nom: z.string(),
  actif: z.boolean(),
  produits: z.number(),
});
export type Category = z.infer<typeof categorySchema>;
export const categoryListSchema = z.array(categorySchema);

/** Corps de `POST /products` et `PATCH /products/:id` (l'unité ne se modifie pas). */
export interface ProductPayload {
  nom?: string;
  unitId?: string;
  categoryId?: string | null;
  /** Fournisseur principal (facultatif, RG-23) ; `null` le retire. */
  supplierId?: string | null;
  prixVente?: number | null;
  prixMin?: number | null;
  /** Tarif gros ; absent sur les anciennes copies (le prix détail s'applique). */
  prixGros?: number | null;
  prixMinGros?: number | null;
  prixAchat?: number;
  seuilAlerte?: number;
  datePeremption?: string | null;
  codeBarres?: string | null;
  imageUrl?: string | null;
  actif?: boolean;
}

/** Une ligne de `PUT /products/:id/packagings`. */
export interface PackagingPayload {
  id?: string;
  nom: string;
  quantiteBase: number;
  prixVente: number | null;
  prixMin: number | null;
  prixGros?: number | null;
  prixMinGros?: number | null;
  codeBarres: string | null;
}

/** Rapport de `POST /products/import` : ce qui est (ou serait) importé, et les lignes refusées. */
export const importReportSchema = z.object({
  simulation: z.boolean(),
  lignes: z.number(),
  valides: z.number(),
  importes: z.number(),
  erreurs: z.array(
    z.object({
      ligne: z.number(),
      produit: z.string().nullable(),
      message: z.string(),
    }),
  ),
});
export type ImportReport = z.infer<typeof importReportSchema>;

/** Réponse de `GET /products/by-barcode/:code` : seul ce dont l'écran a besoin pour ouvrir la fiche. */
export const scanResultSchema = z.object({
  produit: z.object({ id: z.string() }),
  conditionnement: z.object({ nom: z.string() }).nullable(),
});
export type ScanResult = z.infer<typeof scanResultSchema>;

/** Un fournisseur proposé dans le formulaire produit : son nom suffit. */
export const supplierChoiceSchema = z.object({
  id: z.string(),
  nom: z.string(),
  actif: z.boolean(),
});
export type SupplierChoice = z.infer<typeof supplierChoiceSchema>;
