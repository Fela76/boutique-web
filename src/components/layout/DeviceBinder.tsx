"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import * as z from "zod";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { refreshOfflineSession } from "@/lib/auth/offline-session";
import { sessionUserSchema, type SessionUser } from "@/lib/auth/session-user";
import { getInstallationId } from "@/lib/device/installation";
import { getDb } from "@/lib/offline/db";
import { useOnlineStatus } from "@/lib/offline/use-online-status";

const attachedSchema = z.object({ user: sessionUserSchema });

/**
 * Quelqu'un déjà connecté avant l'arrivée des appareils n'a pas d'appareil : dès qu'il y a du réseau,
 * on relie cette installation à sa fiche (A1, A2…) sans le déconnecter, donc sans toucher à sa file
 * d'attente. Une seule tentative par chargement ; si elle échoue, la prochaine connexion s'en charge.
 */
export function DeviceBinder(): null {
  // Lit seulement l'utilisateur déjà chargé par l'écran : aucune requête de plus (et aucune sur la page de connexion).
  const user = useQuery<SessionUser | null>({
    queryKey: keys.auth.me(),
    queryFn: () => null,
    enabled: false,
  }).data;
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const tried = useRef(false);
  const needed = user !== undefined && user !== null && user.deviceId === null;

  useEffect(() => {
    if (!needed || !online || tried.current) return;
    tried.current = true;
    void (async () => {
      try {
        const installationId = await getInstallationId();
        const { user: attached } = await api.post(
          "/auth/attach-device",
          { installationId },
          attachedSchema,
        );
        queryClient.setQueryData(keys.auth.me(), attached);
        await refreshOfflineSession(getDb(), attached).catch(() => undefined);
      } catch {
        // appareil retiré, réseau coupé en route… la connexion suivante réessaiera
      }
    })();
  }, [needed, online, queryClient]);

  return null;
}
