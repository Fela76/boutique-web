import * as z from "zod";
import { checkNewPassword, field } from "@/lib/validation";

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

export const createUserFormSchema = z
  .object({
    nom: field.personName(),
    identifiant: field.identifiant(),
    motDePasseProvisoire: field.newPassword(),
    role: z.enum(["ADMIN", "VENDEUR"]),
  })
  // Le mot de passe ne peut pas être l'identifiant (même règle que l'API).
  .superRefine((value, ctx) => {
    const code = checkNewPassword(value.motDePasseProvisoire, value.identifiant);
    if (code !== null) {
      ctx.addIssue({ code: "custom", path: ["motDePasseProvisoire"], message: code });
    }
  });
export type CreateUserForm = z.infer<typeof createUserFormSchema>;
