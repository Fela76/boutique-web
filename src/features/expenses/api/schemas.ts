import * as z from "zod";

export const METHODS = ["ESPECES", "ORANGE_MONEY", "MTN_MOMO"] as const;
export type Method = (typeof METHODS)[number];

export const expenseCategorySchema = z.object({
  id: z.string(),
  nom: z.string(),
  actif: z.boolean(),
  depenses: z.number().int().nonnegative(),
});
export type ExpenseCategory = z.infer<typeof expenseCategorySchema>;

export const expenseSchema = z.object({
  id: z.string(),
  categoryId: z.string(),
  categorie: z.string(),
  montant: z.number(),
  moyen: z.enum(METHODS),
  /** AAAA-MM-JJ. */
  date: z.string(),
  description: z.string().nullable(),
  creePar: z.string(),
  annulation: z.object({ le: z.string(), motif: z.string(), par: z.string() }).nullable(),
  createdAt: z.string(),
  /** Posé sur l'appareil : la dépense n'est pas encore envoyée. */
  enAttente: z.boolean().optional(),
});
export type Expense = z.infer<typeof expenseSchema>;

export const expensesSummarySchema = z.object({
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
export type ExpensesSummary = z.infer<typeof expensesSummarySchema>;

/** Corps de `POST /expenses` (l'`id` est créé sur l'appareil) et de `PATCH /expenses/:id`. */
export interface ExpensePayload {
  id?: string;
  categoryId?: string;
  montant?: number;
  moyen?: Method;
  date?: string;
  description?: string | null;
}

/** Les filtres de la liste, tels que l'API les comprend. */
export type ExpensesApiQuery = {
  from?: string;
  to?: string;
  categoryId?: string;
  statut?: string;
  search?: string;
  sortBy: string;
  sortOrder: string;
};
