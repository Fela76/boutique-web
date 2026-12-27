"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import * as z from "zod";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";

/** E-mail de récupération du patron : adresse vérifiée, adresse en attente de son code. */
export const recoveryEmailSchema = z.object({
  email: z.string().nullable(),
  enAttente: z.string().nullable(),
  codeExpireLe: z.string().nullable(),
});
export type RecoveryEmail = z.infer<typeof recoveryEmailSchema>;

/** `GET /auth/me/email` (patron seulement : un vendeur recevrait un refus, d'où `enabled`). */
export function useRecoveryEmail(enabled: boolean): UseQueryResult<RecoveryEmail> {
  return useQuery({
    queryKey: keys.auth.recoveryEmail(),
    queryFn: () => api.get("/auth/me/email", recoveryEmailSchema),
    enabled,
  });
}
