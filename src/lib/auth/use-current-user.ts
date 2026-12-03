"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { isOfflineError } from "@/lib/api/errors";
import { getDb } from "@/lib/offline/db";
import { loadOfflineUser, refreshOfflineSession } from "./offline-session";
import { sessionUserSchema, type SessionUser } from "./session-user";

/** Utilisateur connecté (`GET /auth/me` via le proxy). */
export function useCurrentUser(): UseQueryResult<SessionUser> {
  return useQuery({
    queryKey: keys.auth.me(),
    queryFn: async () => {
      try {
        const user = await api.get("/auth/me", sessionUserSchema);
        await refreshOfflineSession(getDb(), user).catch(() => undefined);
        return user;
      } catch (error) {
        // Sans réseau, la dernière session confirmée par le serveur reste valable 7 jours (SYN-05).
        const kept = isOfflineError(error)
          ? await loadOfflineUser(getDb()).catch(() => null)
          : null;
        if (kept === null) throw error;
        return kept;
      }
    },
    staleTime: 5 * 60 * 1000,
  });
}
