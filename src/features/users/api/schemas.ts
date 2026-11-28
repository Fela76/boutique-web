import * as z from "zod";

/** Champs affichés d'un compte ; tout autre champ renvoyé est ignoré. */
export const userSchema = z.object({
  id: z.string(),
  nom: z.string(),
  identifiant: z.string(),
  role: z.enum(["ADMIN", "VENDEUR"]),
  actif: z.boolean(),
  doitChangerMdp: z.boolean(),
  createdAt: z.string(),
});
export type User = z.infer<typeof userSchema>;

export const createUserFormSchema = z.object({
  nom: z.string().trim().min(2).max(80),
  identifiant: z.string().trim().min(3).max(64),
  motDePasseProvisoire: z.string().min(6).max(128),
  role: z.enum(["ADMIN", "VENDEUR"]),
});
export type CreateUserForm = z.infer<typeof createUserFormSchema>;
