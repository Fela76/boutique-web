"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { isOfflineError } from "@/lib/api/errors";
import { keys } from "@/lib/api/query-keys";
import { saveOfflineSession, verifyOfflineLogin } from "@/lib/auth/offline-session";
import type { SessionUser } from "@/lib/auth/session-user";
import { getDb } from "@/lib/offline/db";
import { sessionResponseSchema, type LoginForm } from "./schemas";

/**
 * `POST /api/login` : le handler Next.js range les jetons en cookies et ne
 * renvoie que l'utilisateur.
 */
export function useLogin(): UseMutationResult<SessionUser, Error, LoginForm> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (form: LoginForm) => {
      try {
        const { user } = await api.post("/login", form, sessionResponseSchema);
        // Retient de quoi se reconnecter sans réseau pendant 7 jours (SYN-05).
        await saveOfflineSession(getDb(), form, user).catch(() => undefined);
        return user;
      } catch (error) {
        if (!isOfflineError(error)) throw error;
        const user = await verifyOfflineLogin(getDb(), form).catch(() => null);
        if (user === null) throw error;
        return user;
      }
    },
    onSuccess: (user) => {
      queryClient.setQueryData(keys.auth.me(), user);
    },
  });
}
