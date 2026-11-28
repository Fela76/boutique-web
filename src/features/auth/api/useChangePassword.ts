"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import type { SessionUser } from "@/lib/auth/session-user";
import { sessionResponseSchema, type ChangePasswordForm } from "./schemas";

export function useChangePassword(): UseMutationResult<
  SessionUser,
  Error,
  ChangePasswordForm
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ motDePasseActuel, nouveauMotDePasse }: ChangePasswordForm) =>
      (
        await api.post(
          "/auth/change-password",
          { motDePasseActuel, nouveauMotDePasse },
          sessionResponseSchema,
        )
      ).user,
    onSuccess: (user) => {
      queryClient.setQueryData(keys.auth.me(), user);
    },
  });
}
