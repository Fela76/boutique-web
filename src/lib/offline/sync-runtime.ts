import { isOfflineError } from "@/lib/api/errors";
import { getDb, type BoutiqueDb } from "./db";
import { retryAll, retryDelayMs } from "./outbox";
import { httpSyncApi, isRetryable, syncOnce, type SyncApi } from "./sync-engine";

export type SyncPhase = "idle" | "syncing" | "offline" | "error";

export interface SyncState {
  phase: SyncPhase;
  /** Fin du dernier tour réussi (ISO). */
  lastSyncAt: string | null;
  lastError: string | null;
  /** Échecs d'affilée : règle l'attente avant le prochain essai (5 s, 30 s, 2 min, 10 min). */
  failures: number;
  /** Quand le prochain essai automatique peut avoir lieu (ms epoch). */
  nextRetryAt: number | null;
}

/** On regarde toutes les 30 secondes s'il y a quelque chose à envoyer (SYN-06). */
export const TICK_MS = 30_000;
/** Le catalogue et le stock sont rafraîchis au moins toutes les 5 minutes en ligne (SYN-03). */
export const PULL_EVERY_MS = 5 * 60_000;

export interface RuntimeDeps {
  db: BoutiqueDb;
  server: SyncApi;
  now: () => number;
  isOnline: () => boolean;
}

/**
 * Le moteur d'envoi en arrière-plan : au démarrage, au retour du réseau, toutes les 30 secondes s'il
 * reste des opérations, et à la demande. Après un échec, l'attente grandit (5 s, 30 s, 2 min, 10 min).
 * Un seul tour à la fois. Rien ne se perd : une opération reste dans la file tant que le serveur ne l'a
 * pas acceptée ou refusée.
 */
export class SyncRuntime {
  private state: SyncState = {
    phase: "idle",
    lastSyncAt: null,
    lastError: null,
    failures: 0,
    nextRetryAt: null,
  };
  private listeners = new Set<() => void>();
  private running: Promise<void> | null = null;
  private lastPullAt = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private stopListening: (() => void) | null = null;

  constructor(private readonly deps: RuntimeDeps) {}

  getState = (): SyncState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Démarre : un premier tour tout de suite, puis la veille (réseau, minuterie). */
  start(): void {
    if (this.timer !== null) return;
    void this.syncNow();
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    const onOnline = (): void => {
      this.set({ nextRetryAt: null, failures: 0 });
      void this.syncNow();
    };
    const onOffline = (): void => this.set({ phase: "offline" });
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    this.stopListening = () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.stopListening?.();
    this.stopListening = null;
  }

  /** « Réessayer » : tout ce qui est en erreur ou refusé repart, sans attendre. */
  async retry(): Promise<void> {
    await retryAll(this.deps.db);
    this.set({ nextRetryAt: null, failures: 0 });
    await this.syncNow();
  }

  /** Un tour maintenant (si le réseau est là et qu'aucun tour n'est en cours). */
  syncNow(): Promise<void> {
    if (this.running !== null) return this.running;
    if (!this.deps.isOnline()) {
      this.set({ phase: "offline" });
      return Promise.resolve();
    }
    this.running = this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /** La veille périodique : n'envoie que s'il y a de quoi faire et que l'attente est passée. */
  async tick(): Promise<void> {
    const now = this.deps.now();
    if (this.running !== null) return;
    if (!this.deps.isOnline()) {
      this.set({ phase: "offline" });
      return;
    }
    if (this.state.nextRetryAt !== null && now < this.state.nextRetryAt) return;
    const waiting = await this.deps.db.outbox
      .where("status")
      .anyOf("pending", "error")
      .count();
    if (waiting > 0 || now - this.lastPullAt >= PULL_EVERY_MS) {
      await this.syncNow();
    }
  }

  private async run(): Promise<void> {
    this.set({ phase: "syncing" });
    try {
      await syncOnce(this.deps.db, this.deps.server, () => new Date(this.deps.now()));
      this.lastPullAt = this.deps.now();
      this.set({
        phase: "idle",
        lastSyncAt: new Date(this.deps.now()).toISOString(),
        lastError: null,
        failures: 0,
        nextRetryAt: null,
      });
    } catch (error) {
      const failures = this.state.failures + 1;
      const offline = isOfflineError(error);
      this.set({
        phase: offline ? "offline" : "error",
        lastError: error instanceof Error ? error.message : "Erreur inconnue.",
        failures,
        nextRetryAt: isRetryable(error)
          ? this.deps.now() + retryDelayMs(failures - 1)
          : null,
      });
    }
  }

  private set(patch: Partial<SyncState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
}

let instance: SyncRuntime | null = null;

/** Le moteur de cet appareil (un seul). */
export function getSyncRuntime(): SyncRuntime {
  instance ??= new SyncRuntime({
    db: getDb(),
    server: httpSyncApi,
    now: () => Date.now(),
    isOnline: () => navigator.onLine,
  });
  return instance;
}
