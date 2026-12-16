"use client";

import { useEffect } from "react";
import { useOnlineStatus } from "./use-online-status";

/** Pages ouvertes à tous, gardées sans cookie : la connexion hors ligne (SYN-05) en a besoin. */
const PUBLIC_ROUTES = ["/connexion"];

/**
 * Demande au service worker de garder toutes les pages de l'application (production
 * seulement). Il ne télécharge qu'une fois par version déployée ; un essai interrompu
 * reprend au retour du réseau.
 */
export function useOfflineWarmup(enabled: boolean): void {
  const online = useOnlineStatus();
  useEffect(() => {
    if (!enabled || !online) return;
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    void navigator.serviceWorker.ready.then((registration) => {
      if (cancelled) return;
      const channel = new MessageChannel();
      channel.port1.onmessage = (event: MessageEvent<{ ok: boolean }>) => {
        if (event.data.ok) document.documentElement.dataset.horsLigne = "pret";
        channel.port1.close();
      };
      registration.active?.postMessage(
        {
          type: "WARM",
          build: process.env.NEXT_PUBLIC_BUILD_ID ?? "",
          routes: (process.env.NEXT_PUBLIC_OFFLINE_ROUTES ?? "")
            .split(",")
            .filter(Boolean),
          publicRoutes: PUBLIC_ROUTES,
        },
        [channel.port2],
      );
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, online]);
}
