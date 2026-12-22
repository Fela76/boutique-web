import type { BoutiqueDb } from "./db";

/**
 * Compteur de numéros de reçu de CET appareil (RG-18) : « A1-000042 » = le code de l'appareil et
 * son compteur, sans trou. Il marche sans réseau. Deux repères sont gardés :
 *  - le dernier numéro donné ici ;
 *  - le dernier numéro que le serveur connaît pour cet appareil (reçu à chaque synchronisation),
 *    qui rattrape un compteur local en retard (réinstallation, données effacées, vente reçue d'ailleurs).
 * Le suivant est toujours au-dessus des deux.
 */
const lastKey = (code: string): string => `receipt-last:${code}`;
const serverKey = (code: string): string => `receipt-server:${code}`;

export function formatReceiptNumber(code: string, counter: number): string {
  return `${code}-${String(counter).padStart(6, "0")}`;
}

async function readCounter(db: BoutiqueDb, key: string): Promise<number> {
  const value = Number((await db.meta.get(key))?.value ?? 0);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/**
 * Réserve le numéro suivant. À appeler DANS la transaction Dexie qui enregistre la vente
 * (tables : `meta` comprise) : numéro et vente passent ensemble ou pas du tout, jamais de trou.
 */
export async function reserveReceiptNumber(
  db: BoutiqueDb,
  code: string,
): Promise<string> {
  const next =
    Math.max(
      await readCounter(db, lastKey(code)),
      await readCounter(db, serverKey(code)),
    ) + 1;
  await db.meta.put({ key: lastKey(code), value: String(next) });
  return formatReceiptNumber(code, next);
}

/** Retient le dernier numéro connu du serveur pour cet appareil (jamais en arrière). */
export async function noteServerReceiptCounter(
  db: BoutiqueDb,
  code: string,
  last: number,
): Promise<void> {
  if ((await readCounter(db, serverKey(code))) >= last) return;
  await db.meta.put({ key: serverKey(code), value: String(last) });
}
