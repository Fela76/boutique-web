"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect } from "react";
import { syncCatalog, CATALOG_SYNCED_AT } from "./catalog-sync";
import { getDb } from "./db";
import { useOnlineStatus } from "./use-online-status";

/** Le catalogue est recopié toutes les 5 minutes en ligne (SYN-03). */
export const CATALOG_REFRESH_MS = 5 * 60 * 1000;

/**
 * Garde la copie locale du catalogue à jour : à l'ouverture, au retour du
 * réseau, puis toutes les 5 minutes. Hors ligne ou en cas d'échec, l'ancienne
 * copie reste en place. Demande aussi au navigateur de ne pas effacer les
 * données de l'appareil (SYN-09).
 */
export function useCatalogSync(enabled: boolean): void {
  const online = useOnlineStatus();

  useEffect(() => {
    if (!enabled || !online) return;
    void navigator.storage?.persist?.();

    let running = false;
    const refresh = async (): Promise<void> => {
      if (running) return;
      running = true;
      try {
        await syncCatalog();
      } catch {
        // Réseau coupé en route, serveur indisponible : on garde la copie actuelle.
      } finally {
        running = false;
      }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), CATALOG_REFRESH_MS);
    return () => clearInterval(timer);
  }, [enabled, online]);
}

/** Date de la dernière copie du catalogue (ISO), `null` s'il n'y en a pas, `undefined` pendant la lecture. */
export function useCatalogSyncedAt(): string | null | undefined {
  return useLiveQuery(
    async () => (await getDb().meta.get(CATALOG_SYNCED_AT))?.value ?? null,
    [],
  );
}
