import { isOfflineError } from "./errors";

/** Au-delà, si l'appareil a une copie, on ne fait plus attendre la personne. */
export const SLOW_AFTER_MS = 6_000;

/**
 * Lit sur le serveur, avec la copie de l'appareil en secours : tout de suite si le serveur est
 * injoignable, au bout de `ms` si le réseau est là mais ne répond pas (crédit épuisé, 2G).
 * Sans copie (`fallback` rend `null`), on attend le serveur jusqu'au bout. Une vraie erreur du
 * serveur (401, 403, 404…) n'est jamais masquée.
 */
export function serverOrCopy<T>(
  fromServer: () => Promise<T>,
  fallback: () => Promise<T | null>,
  ms: number = SLOW_AFTER_MS,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      fallback().then(
        (copy) => {
          if (copy !== null) resolve(copy);
        },
        () => undefined,
      );
    }, ms);
    fromServer()
      .finally(() => clearTimeout(timer))
      .then(resolve, async (error: unknown) => {
        if (!isOfflineError(error)) throw error;
        const copy = await fallback();
        if (copy === null) throw error;
        resolve(copy);
      })
      .catch(reject);
  });
}
