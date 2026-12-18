"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { updateOfflinePassword } from "@/lib/auth/offline-session";
import type { SessionUser } from "@/lib/auth/session-user";
import { getDb } from "@/lib/offline/db";
import { sessionResponseSchema, type ChangePasswordForm } from "./schemas";

export function useChangePassword(): UseMutationResult<
  SessionUser,
  Error,
  ChangePasswordForm
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ motDePasseActuel, nouveauMotDePasse }: ChangePasswordForm) => {
      const { user } = await api.post(
        "/auth/change-password",
        { motDePasseActuel, nouveauMotDePasse },
        sessionResponseSchema,
      );
      // La connexion sans réseau doit suivre le nouveau mot de passe, pas l'ancien.
      await updateOfflinePassword(getDb(), nouveauMotDePasse, user).catch(
        () => undefined,
      );
      return user;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(keys.auth.me(), user);
    },
  });
}
