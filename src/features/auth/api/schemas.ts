import * as z from "zod";
import { field } from "@/lib/validation";
import { sessionUserSchema } from "@/lib/auth/session-user";

/** La connexion ne durcit rien : un ancien mot de passe de 6 caractères doit toujours passer. */
export const loginFormSchema = z.object({
  identifiant: z.string().trim().min(1).max(64),
  motDePasse: z.string().min(1).max(128),
});
export type LoginForm = z.infer<typeof loginFormSchema>;

export const changePasswordFormSchema = z
  .object({
    motDePasseActuel: field.loginPassword(),
    nouveauMotDePasse: field.newPassword(),
    confirmation: z.string(),
  })
  .refine((v) => v.nouveauMotDePasse === v.confirmation, {
    path: ["confirmation"],
    message: "differents",
  })
  // Un mot de passe provisoire « changé » en lui-même resterait connu de l'administrateur.
  .refine((v) => v.nouveauMotDePasse !== v.motDePasseActuel, {
    path: ["nouveauMotDePasse"],
    message: "identique",
  });
export type ChangePasswordForm = z.infer<typeof changePasswordFormSchema>;

/** Réponse des handlers `/api/login` et `/api/auth/change-password`. */
export const sessionResponseSchema = z.object({ user: sessionUserSchema });
