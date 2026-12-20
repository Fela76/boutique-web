import * as z from "zod";

const methodSchema = z.enum(["ESPECES", "ORANGE_MONEY", "MTN_MOMO"]);
/** Détail ou gros ; `null` : vente d'avant les tarifs (« non classé »). */
const tarifSchema = z.enum(["DETAIL", "GROS"]).nullable();

export const salesReportSchema = z.object({
  from: z.string(),
  to: z.string(),
  nombre: z.number(),
  total: z.number(),
  encaisse: z.number(),
  credit: z.number(),
  remises: z.number(),
  marge: z.number(),
  parMoyen: z.array(z.object({ moyen: methodSchema, montant: z.number() })),
  parVendeur: z.array(
    z.object({
      vendeurId: z.string(),
      vendeur: z.string(),
      nombre: z.number(),
      total: z.number(),
    }),
  ),
  parTarif: z
    .array(z.object({ tarif: tarifSchema, ventes: z.number(), montant: z.number() }))
    .default([]),
  parJour: z.array(z.object({ date: z.string(), nombre: z.number(), total: z.number() })),
});
export type SalesReport = z.infer<typeof salesReportSchema>;

export const topProductsSchema = z.object({
  par: z.enum(["quantite", "montant"]),
  produits: z.array(
    z.object({
      productId: z.string(),
      nom: z.string(),
      quantite: z.number(),
      montant: z.number(),
    }),
  ),
});
export type TopProducts = z.infer<typeof topProductsSchema>;

export const pricesReportSchema = z.object({
  lignes: z.array(
    z.object({
      productId: z.string(),
      nom: z.string(),
      libelle: z.string(),
      tarif: tarifSchema.default(null),
      vendeurId: z.string(),
      vendeur: z.string(),
      quantite: z.number(),
      prixMoyen: z.number(),
      prixBas: z.number(),
      prixHaut: z.number(),
      ecartMoyen: z.number().nullable(),
    }),
  ),
});
export type PricesReport = z.infer<typeof pricesReportSchema>;

export const stockReportSchema = z.object({
  valeur: z.number(),
  produits: z.number(),
  pertes: z.array(
    z.object({
      motif: z.string(),
      mouvements: z.number(),
      quantite: z.number(),
      valeur: z.number(),
    }),
  ),
  totalPertes: z.number(),
  jours: z.number(),
  dorment: z.array(
    z.object({
      productId: z.string(),
      nom: z.string(),
      stock: z.number(),
      valeur: z.number(),
      derniereVente: z.string().nullable(),
    }),
  ),
});
export type StockReport = z.infer<typeof stockReportSchema>;

export const expensesReportSchema = z.object({
  total: z.number(),
  nombre: z.number(),
  parCategorie: z.array(
    z.object({
      categoryId: z.string(),
      categorie: z.string(),
      total: z.number(),
      nombre: z.number(),
    }),
  ),
});
export type ExpensesReport = z.infer<typeof expensesReportSchema>;

export const debtsReportSchema = z.object({
  totalDette: z.number(),
  avecDette: z.number(),
  clients: z.array(
    z.object({
      id: z.string(),
      nom: z.string(),
      telephone: z.string().nullable(),
      dette: z.number(),
    }),
  ),
});
export type DebtsReport = z.infer<typeof debtsReportSchema>;

/** La période demandée à l'API (AAAA-MM-JJ). */
export type PeriodQuery = { from: string; to: string };
