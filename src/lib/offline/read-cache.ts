import { getDb } from "./db";

/**
 * Copie, sur l'appareil, des réponses de lecture de l'API. Le client HTTP la remplit à chaque
 * lecture réussie et la relit seulement quand le serveur est injoignable : les écrans de gestion
 * (stock, achats, rapports…) montrent alors leurs dernières données au lieu d'une erreur.
 */
const KEPT_PATHS = [
  "/anomalies",
  "/boutique",
  "/categories",
  "/customers",
  "/devices",
  "/expense-categories",
  "/expenses",
  "/inventories",
  "/purchases",
  "/reports",
  "/sales",
  "/stock",
  "/suppliers",
  "/units",
  "/users",
];

const MAX_ENTRIES = 400;

function isKept(path: string, query: URLSearchParams): boolean {
  // L'Accueil et « Ventes du jour » ont leur propre version hors ligne, avec les ventes de l'appareil.
  if (path === "/reports/dashboard") return false;
  if ((path === "/sales" || path === "/sales/summary") && !query.has("sortBy"))
    return false;
  return KEPT_PATHS.some((kept) => path === kept || path.startsWith(`${kept}/`));
}

/** La clé d'une adresse `/api/…` (paramètres triés), ou `null` si cette lecture ne se garde pas. */
export function readKey(url: string): string | null {
  const parsed = new URL(url, "http://local");
  const path = parsed.pathname.replace(/^\/api/, "");
  if (!isKept(path, parsed.searchParams)) return null;
  parsed.searchParams.sort();
  return `${path}?${parsed.searchParams.toString()}`;
}

/** Garde une réponse. Ne bloque jamais l'écran : un appareil sans stockage continue en ligne. */
export async function keepRead(key: string, payload: unknown): Promise<void> {
  try {
    const db = getDb();
    await db.reads.put({ key, payload, savedAt: Date.now() });
    const excess = (await db.reads.count()) - MAX_ENTRIES;
    if (excess > 0) {
      await db.reads.bulkDelete(
        await db.reads.orderBy("savedAt").limit(excess).primaryKeys(),
      );
    }
  } catch {
    // Stockage plein ou indisponible.
  }
}

/** La dernière réponse gardée pour cette clé, ou `null`. Signale à l'écran qu'il montre une copie. */
export async function recallRead(key: string): Promise<{ payload: unknown } | null> {
  try {
    const entry = await getDb().reads.get(key);
    if (entry === undefined) return null;
    setServedAt(entry.savedAt);
    return { payload: entry.payload };
  } catch {
    return null;
  }
}

export async function clearReads(): Promise<void> {
  setServedAt(null);
  await getDb().reads.clear();
}

/** Les copies appartiennent à un compte : un autre utilisateur du même téléphone ne les voit pas. */
export async function claimReads(owner: string): Promise<void> {
  const db = getDb();
  if ((await db.meta.get("reads.owner"))?.value === owner) return;
  await clearReads();
  await db.meta.put({ key: "reads.owner", value: owner });
}

let servedAt: number | null = null;
const listeners = new Set<() => void>();

/** Date de la copie montrée en ce moment ; `null` quand les données viennent du serveur. */
export function getServedAt(): number | null {
  return servedAt;
}

export function setServedAt(value: number | null): void {
  if (value === servedAt) return;
  servedAt = value;
  for (const listener of listeners) listener();
}

export function subscribeServedAt(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
