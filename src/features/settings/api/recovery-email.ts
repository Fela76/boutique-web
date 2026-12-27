"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import * as z from "zod";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { field } from "@/lib/validation";
import { recoveryEmailSchema, type RecoveryEmail } from "@/lib/auth/recovery-email";

/** Nouvelle adresse + mot de passe actuel. */
export const recoveryEmailFormSchema = z.object({
  email: field.email(false),
  motDePasse: field.loginPassword(),
});
export type RecoveryEmailForm = z.infer<typeof recoveryEmailFormSchema>;

/** Code à 6 chiffres reçu par e-mail. */
export const emailCodeFormSchema = z.object({ code: field.code() });
export type EmailCodeForm = z.infer<typeof emailCodeFormSchema>;

/** `POST /auth/me/email` : envoie un code à la nouvelle adresse (mot de passe actuel exigé). */
export function useRequestRecoveryEmail(): UseMutationResult<
  RecoveryEmail,
  Error,
  RecoveryEmailForm
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post("/auth/me/email", body, recoveryEmailSchema),
    onSuccess: (state) => queryClient.setQueryData(keys.auth.recoveryEmail(), state),
  });
}

/** `POST /auth/me/email/verification` : confirme l'adresse avec le code reçu. */
export function useVerifyRecoveryEmail(): UseMutationResult<
  RecoveryEmail,
  Error,
  EmailCodeForm
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) =>
      api.post("/auth/me/email/verification", body, recoveryEmailSchema),
    onSuccess: (state) => queryClient.setQueryData(keys.auth.recoveryEmail(), state),
  });
}
