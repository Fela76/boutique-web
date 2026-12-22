/** Début de l'adresse d'une photo servie par l'API (même valeur que l'API et le service worker). */
const PRODUCT_IMAGE = /^\/api\/products\/[0-9a-f-]{36}\/image\?v=/;
const PARALLEL = 3;

/** Vrai pour une photo que l'API sert à part (pas une photo « data: » ni une adresse externe). */
export function isServedImage(url: string | null | undefined): url is string {
  return typeof url === "string" && PRODUCT_IMAGE.test(url);
}

/**
 * Télécharge en arrière-plan les photos reçues, pour qu'elles s'affichent sans réseau : le service
 * worker les garde au passage (cache d'abord). Trois à la fois, sans jamais gêner l'écran ; une photo
 * qui échoue sera simplement redemandée quand on la regardera.
 */
export function prefetchProductImages(
  urls: readonly (string | null | undefined)[],
): void {
  if (typeof fetch !== "function") return;
  const queue = [...new Set(urls.filter(isServedImage))];
  if (queue.length === 0) return;
  const worker = async (): Promise<void> => {
    for (let url = queue.shift(); url !== undefined; url = queue.shift()) {
      try {
        await fetch(url, { credentials: "same-origin" });
      } catch {
        // hors ligne ou serveur absent : tant pis, on réessaiera à l'affichage
      }
    }
  };
  for (let i = 0; i < Math.min(PARALLEL, queue.length); i += 1) void worker();
}
