"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { userSchema, type User } from "./schemas";

export interface UserChanges {
  nom?: string;
  role?: "ADMIN" | "VENDEUR";
  actif?: boolean;
}

/** `PATCH /users/:id` : renommer, changer le rôle, suspendre ou réactiver (en ligne seulement). */
export function useUpdateUser(id: string): UseMutationResult<User, Error, UserChanges> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: UserChanges) => api.patch(`/users/${id}`, changes, userSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.users.all }),
  });
}

/** `POST /users/:id/reset-password` : un nouveau mot de passe provisoire. */
export function useResetPassword(id: string): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (motDePasseProvisoire: string) =>
      api.postNoContent(`/users/${id}/reset-password`, { motDePasseProvisoire }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.users.all }),
  });
}
