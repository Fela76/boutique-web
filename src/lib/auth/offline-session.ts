import type { BoutiqueDb } from "@/lib/offline/db";
import type { SessionUser } from "./session-user";

const KEY = "session.offline";
/** Une connexion en ligne permet de se reconnecter sans réseau pendant 7 jours (SYN-05). */
export const OFFLINE_SESSION_DAYS = 7;
const DAY_MS = 86_400_000;
const ITERATIONS = 120_000;

interface Stored {
  identifiant: string;
  /** Sel et empreinte du mot de passe (PBKDF2) : le mot de passe lui-même n'est jamais gardé. */
  salt: string;
  hash: string;
  user: SessionUser;
  /** Dernière fois que le serveur a confirmé cette session. */
  savedAt: string;
}

const toBase64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

async function derive(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    key,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

async function read(db: BoutiqueDb): Promise<Stored | null> {
  const raw = (await db.meta.get(KEY))?.value;
  return raw === undefined ? null : (JSON.parse(raw) as Stored);
}

/** Après une connexion en ligne : retient de quoi se reconnecter sans réseau. */
export async function saveOfflineSession(
  db: BoutiqueDb,
  credentials: { identifiant: string; motDePasse: string },
  user: SessionUser,
  now: Date = new Date(),
): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const stored: Stored = {
    identifiant: credentials.identifiant.trim(),
    salt: toBase64(salt),
    hash: await derive(credentials.motDePasse, salt),
    user,
    savedAt: now.toISOString(),
  };
  await db.meta.put({ key: KEY, value: JSON.stringify(stored) });
}

/**
 * Après un changement de mot de passe : l'empreinte gardée devient celle du NOUVEAU mot de passe
 * (l'ancien, provisoire, ne doit plus ouvrir la session hors ligne).
 */
export async function updateOfflinePassword(
  db: BoutiqueDb,
  newPassword: string,
  user: SessionUser,
  now: Date = new Date(),
): Promise<void> {
  const stored = await read(db);
  if (stored === null || stored.user.id !== user.id) return;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  await db.meta.put({
    key: KEY,
    value: JSON.stringify({
      ...stored,
      salt: toBase64(salt),
      hash: await derive(newPassword, salt),
      user,
      savedAt: now.toISOString(),
    }),
  });
}

/** Le serveur vient de confirmer la session : le droit de travailler hors ligne repart pour 7 jours. */
export async function refreshOfflineSession(
  db: BoutiqueDb,
  user: SessionUser,
  now: Date = new Date(),
): Promise<void> {
  const stored = await read(db);
  if (stored === null || stored.user.id !== user.id) return;
  await db.meta.put({
    key: KEY,
    value: JSON.stringify({ ...stored, user, savedAt: now.toISOString() }),
  });
}

function isFresh(stored: Stored, now: Date): boolean {
  return (
    now.getTime() - new Date(stored.savedAt).getTime() <= OFFLINE_SESSION_DAYS * DAY_MS
  );
}

/** L'utilisateur de la dernière session en ligne, tant qu'elle a moins de 7 jours. */
export async function loadOfflineUser(
  db: BoutiqueDb,
  now: Date = new Date(),
): Promise<SessionUser | null> {
  const stored = await read(db);
  return stored !== null && isFresh(stored, now) ? stored.user : null;
}

/** Connexion sans réseau : le même identifiant et le même mot de passe que la dernière connexion en ligne. */
export async function verifyOfflineLogin(
  db: BoutiqueDb,
  credentials: { identifiant: string; motDePasse: string },
  now: Date = new Date(),
): Promise<SessionUser | null> {
  const stored = await read(db);
  if (stored === null || !isFresh(stored, now)) return null;
  if (stored.identifiant !== credentials.identifiant.trim()) return null;
  const hash = await derive(credentials.motDePasse, fromBase64(stored.salt));
  return hash === stored.hash ? stored.user : null;
}

/** Efface la session gardée (déconnexion volontaire). */
export async function clearOfflineSession(db: BoutiqueDb): Promise<void> {
  await db.meta.delete(KEY);
}
