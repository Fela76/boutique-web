/**
 * Identifiant d'installation : tiré au hasard à la première ouverture, gardé deux fois (localStorage
 * et IndexedDB, au cas où l'un des deux serait vidé), envoyé à chaque connexion. Il relie ce
 * navigateur à sa fiche appareil (A1, A2…). Il ne change JAMAIS à la déconnexion : seule une
 * réinstallation (données du navigateur effacées) en crée un nouveau, donc un nouvel appareil.
 */
const KEY = "boutik.installation";
const DB_NAME = "boutik-installation";
const STORE = "kv";
const FORMAT = /^[A-Za-z0-9-]{16,64}$/;

function valid(value: unknown): value is string {
  return typeof value === "string" && FORMAT.test(value);
}

function readLocal(): string | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return valid(value) ? value : null;
  } catch {
    return null;
  }
}

function writeLocal(id: string): void {
  try {
    window.localStorage.setItem(KEY, id);
  } catch {
    // stockage plein ou interdit : la copie IndexedDB reste
  }
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

async function readDb(): Promise<string | null> {
  const db = await openDb();
  if (db === null) return null;
  return new Promise((resolve) => {
    try {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(KEY);
      request.onsuccess = () => {
        db.close();
        resolve(valid(request.result) ? request.result : null);
      };
      request.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeDb(id: string): Promise<void> {
  const db = await openDb();
  if (db === null) return;
  await new Promise<void>((resolve) => {
    try {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).put(id, KEY);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

let pending: Promise<string> | null = null;

async function load(): Promise<string> {
  const local = readLocal();
  const stored = local ?? (await readDb());
  if (stored !== null) {
    // Une des deux copies a disparu : on la remet.
    if (local === null) writeLocal(stored);
    else if ((await readDb()) === null) await writeDb(stored);
    return stored;
  }
  const fresh = crypto.randomUUID();
  writeLocal(fresh);
  await writeDb(fresh);
  return fresh;
}

/** L'identifiant de cette installation (créé au premier appel). */
export function getInstallationId(): Promise<string> {
  pending ??= load().catch((error: unknown) => {
    pending = null;
    throw error;
  });
  return pending;
}

/** Pour les tests : oublie la copie en mémoire. */
export function resetInstallationCache(): void {
  pending = null;
}
