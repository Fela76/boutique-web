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

/**
 * Garde une réponse. Ne bloque jamais l'écran : un appareil sans stockage continue en ligne.
 * Rend `true` si elle diffère de la copie précédente.
 */
export async function keepRead(key: string, payload: unknown): Promise<boolean> {
  try {
    const db = getDb();
    const before = await db.reads.get(key);
    await db.reads.put({ key, payload, savedAt: Date.now() });
    const excess = (await db.reads.count()) - MAX_ENTRIES;
    if (excess > 0) {
      await db.reads.bulkDelete(
        await db.reads.orderBy("savedAt").limit(excess).primaryKeys(),
      );
    }
    return JSON.stringify(before?.payload) !== JSON.stringify(payload);
  } catch {
    // Stockage plein ou indisponible.
    return false;
  }
}

/** L'heure de la copie la plus récente, ou `null` si rien n'est gardé. */
export async function lastKeptAt(): Promise<number | null> {
  try {
    return (await getDb().reads.orderBy("savedAt").last())?.savedAt ?? null;
  } catch {
    return null;
  }
}

/** La dernière réponse gardée pour cette clé, ou `null`. */
export async function recallRead(key: string): Promise<{ payload: unknown } | null> {
  try {
    const entry = await getDb().reads.get(key);
    if (entry === undefined) return null;
    return { payload: entry.payload };
  } catch {
    return null;
  }
}

export async function clearReads(): Promise<void> {
  await getDb().reads.clear();
}

/** Les copies appartiennent à un compte : un autre utilisateur du même téléphone ne les voit pas. */
export async function claimReads(owner: string): Promise<void> {
  const db = getDb();
  if ((await db.meta.get("reads.owner"))?.value === owner) return;
  await clearReads();
  await db.meta.put({ key: "reads.owner", value: owner });
}
