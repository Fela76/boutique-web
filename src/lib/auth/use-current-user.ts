"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { sessionUserSchema, type SessionUser } from "./session-user";

/** Utilisateur connecté (`GET /auth/me` via le proxy). */
export function useCurrentUser(): UseQueryResult<SessionUser> {
  return useQuery({
    queryKey: keys.auth.me(),
    queryFn: () => api.get("/auth/me", sessionUserSchema),
    staleTime: 5 * 60 * 1000,
  });
}
