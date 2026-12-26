import * as z from "zod";
import { field } from "@/lib/validation";

/** Champs affichés d'une catégorie ; tout autre champ renvoyé est ignoré. */
export const categorySchema = z.object({
  id: z.string(),
  nom: z.string(),
  actif: z.boolean(),
  produits: z.number().int().nonnegative(),
});
export type Category = z.infer<typeof categorySchema>;

export const categoryListSchema = z.array(categorySchema);

export const categoryFormSchema = z.object({
  nom: field.commercialName(60),
});
export type CategoryForm = z.infer<typeof categoryFormSchema>;

/** Modification : un nouveau nom, un changement d'état, ou les deux. */
export interface CategoryChanges {
  nom?: string;
  actif?: boolean;
}
