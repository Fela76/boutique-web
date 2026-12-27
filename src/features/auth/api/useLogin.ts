"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { isApiError, isOfflineError } from "@/lib/api/errors";
import { keys } from "@/lib/api/query-keys";
import {
  clearOfflineSession,
  saveOfflineSession,
  verifyOfflineLogin,
} from "@/lib/auth/offline-session";
import type { SessionUser } from "@/lib/auth/session-user";
import { getInstallationId } from "@/lib/device/installation";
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
        // L'identifiant d'installation relie ce navigateur à sa fiche appareil (A1, A2…).
        const installationId = await getInstallationId().catch(() => undefined);
        const { user } = await api.post(
          "/login",
          installationId === undefined ? form : { ...form, installationId },
          sessionResponseSchema,
        );
        // Retient de quoi se reconnecter sans réseau pendant 7 jours (SYN-05).
        await saveOfflineSession(getDb(), form, user).catch(() => undefined);
        return user;
      } catch (error) {
        if (isApiError(error) && error.code === "ACCOUNT_DISABLED") {
          // Compte coupé : plus de connexion sans réseau non plus.
          await clearOfflineSession(getDb()).catch(() => undefined);
        }
        if (isApiError(error) && error.status === 401) {
          // Le serveur refuse ce mot de passe, mais la copie de cet appareil l'accepte encore : il
          // a changé ailleurs (réinitialisation par e-mail). L'ancienne empreinte est effacée.
          const stale = await verifyOfflineLogin(getDb(), form).catch(() => null);
          if (stale !== null) await clearOfflineSession(getDb()).catch(() => undefined);
        }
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
