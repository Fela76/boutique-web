import * as z from "zod";
import { sessionUserSchema } from "@/lib/auth/session-user";

export const loginFormSchema = z.object({
  identifiant: z.string().trim().min(3).max(64),
  motDePasse: z.string().min(6).max(128),
});
export type LoginForm = z.infer<typeof loginFormSchema>;

export const changePasswordFormSchema = z
  .object({
    motDePasseActuel: z.string().min(6).max(128),
    nouveauMotDePasse: z.string().min(6).max(128),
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
