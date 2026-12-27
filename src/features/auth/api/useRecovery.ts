"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { clearOfflineSession } from "@/lib/auth/offline-session";
import { getDb } from "@/lib/offline/db";
import { forgotResponseSchema, type ForgotForm } from "./schemas";

/** `POST /auth/forgot-password` : la réponse est la même pour tout compte. */
export function useForgotPassword(): UseMutationResult<unknown, Error, ForgotForm> {
  return useMutation({
    mutationFn: ({ identifiant }: ForgotForm) =>
      api.post("/auth/forgot-password", { identifiant }, forgotResponseSchema),
  });
}

/** `POST /auth/reset-password/check` : le lien est-il encore bon ? (ne le consomme pas) */
export function useCheckResetLink(): UseMutationResult<void, Error, string> {
  return useMutation({
    mutationFn: (jeton: string) =>
      api.postNoContent("/auth/reset-password/check", { jeton }),
  });
}

/** `POST /auth/reset-password` : choisit le nouveau mot de passe avec le lien reçu. */
export function useResetPassword(): UseMutationResult<
  void,
  Error,
  { jeton: string; nouveauMotDePasse: string }
> {
  return useMutation({
    mutationFn: (body) => api.postNoContent("/auth/reset-password", body),
    // L'ancien mot de passe ne doit plus ouvrir la session hors ligne de cet appareil.
    onSuccess: () => clearOfflineSession(getDb()).catch(() => undefined),
  });
}
