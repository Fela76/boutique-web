"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { serverOrCopy } from "@/lib/api/slow-network";
import { getDb } from "@/lib/offline/db";
import { loadOfflineUser, refreshOfflineSession } from "./offline-session";
import { sessionUserSchema, type SessionUser } from "./session-user";

/** Utilisateur connecté (`GET /auth/me` via le proxy). */
export function useCurrentUser(): UseQueryResult<SessionUser> {
  return useQuery({
    queryKey: keys.auth.me(),
    // Sans réseau ou réseau muet, la dernière session confirmée par le serveur reste valable 7 jours (SYN-05).
    queryFn: () =>
      serverOrCopy(
        async () => {
          const user = await api.get("/auth/me", sessionUserSchema);
          await refreshOfflineSession(getDb(), user).catch(() => undefined);
          return user;
        },
        () => loadOfflineUser(getDb()).catch(() => null),
      ),
    staleTime: 5 * 60 * 1000,
  });
}
