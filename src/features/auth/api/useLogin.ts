"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import type { SessionUser } from "@/lib/auth/session-user";
import { sessionResponseSchema, type LoginForm } from "./schemas";

/**
 * `POST /api/login` : le handler Next.js range les jetons en cookies et ne
 * renvoie que l'utilisateur.
 */
export function useLogin(): UseMutationResult<SessionUser, Error, LoginForm> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (form: LoginForm) =>
      (await api.post("/login", form, sessionResponseSchema)).user,
    onSuccess: (user) => {
      queryClient.setQueryData(keys.auth.me(), user);
    },
  });
}
