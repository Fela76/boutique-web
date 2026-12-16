"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api/client";
import { getDb } from "@/lib/offline/db";
import { pendingCount } from "@/lib/offline/outbox";
import { clearReads } from "@/lib/offline/read-cache";

/**
 * Ferme la session côté serveur, puis renvoie vers la connexion. Tant que des opérations attendent
 * d'être envoyées, la déconnexion est bloquée (SYN-08) : on ouvre l'écran Synchronisation, qui dit pourquoi.
 */
export function useLogout(): () => Promise<void> {
  const router = useRouter();
  return async () => {
    if ((await pendingCount(getDb())) > 0) {
      router.push("/synchronisation?deconnexion=bloquee");
      return;
    }
    await api.postNoContent("/logout").catch(() => undefined);
    await clearReads().catch(() => undefined);
    router.replace("/connexion");
  };
}
