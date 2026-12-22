import { api } from "@/lib/api/client";
import { clearOfflineSession } from "@/lib/auth/offline-session";
import { getDb } from "@/lib/offline/db";
import { clearReads } from "@/lib/offline/read-cache";

/** Délai laissé à la personne entre le message et la déconnexion. */
export const DISABLED_GRACE_SECONDS = 60;

type Listener = (deadline: number | null) => void;

let deadline: number | null = null;
const listeners = new Set<Listener>();

/** L'API vient de dire que le compte est désactivé : le message s'affiche, le compte à rebours part. */
export function noteAccountDisabled(now: number = Date.now()): void {
  if (deadline !== null) return;
  deadline = now + DISABLED_GRACE_SECONDS * 1000;
  for (const listener of listeners) listener(deadline);
}

export function currentDeadline(): number | null {
  return deadline;
}

export function subscribeAccountDisabled(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetAccountDisabled(): void {
  deadline = null;
  for (const listener of listeners) listener(null);
}

/** Déconnexion forcée : session fermée, copies de l'appareil effacées, retour à la connexion avec le motif. */
export async function signOutDisabled(): Promise<void> {
  await api.postNoContent("/logout").catch(() => undefined);
  await clearReads().catch(() => undefined);
  await clearOfflineSession(getDb()).catch(() => undefined);
  // Chargement complet voulu (pas `router.push`) : la mémoire de l'application (jetons, caches de requêtes)
  // doit être vidée, et cette fonction est appelée hors de tout composant.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- rechargement complet volontaire
  window.location.assign("/connexion?desactive=1");
}
