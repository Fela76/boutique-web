// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { BoutiqueDb } from "./db";
import { enqueue } from "./outbox";
import type { SyncApi } from "./sync-engine";
import { PULL_EVERY_MS, SyncRuntime } from "./sync-runtime";
import type { Pull, PushResponse } from "./sync-schemas";

const base = { userId: "u1", deviceId: "d1", payload: {} };
const emptyPull: Pull = {
  cursor: "0",
  hasMore: false,
  boutique: { nom: "B", adresse: null, telephone: null, plafondRemisePct: 0 },
  produits: [],
  conditionnements: [],
  categories: [],
  unites: [],
  clients: [],
  stocks: [],
  supprimes: [],
};
const network = () =>
  new ApiError({ status: 0, code: "NETWORK", message: "Pas de connexion." });

describe("SyncRuntime", () => {
  let db: BoutiqueDb;
  let clock: number;
  let online: boolean;
  let pushes: number;
  let failing: boolean;
  let runtime: SyncRuntime;

  const server: SyncApi = {
    push: (ops) => {
      pushes += 1;
      if (failing) return Promise.reject(network());
      return Promise.resolve<PushResponse>({
        resultats: (ops as { opId: string }[]).map((o) => ({
          opId: o.opId,
          statut: "APPLIQUEE",
          erreur: null,
          code: null,
        })),
      });
    },
    pull: () => (failing ? Promise.reject(network()) : Promise.resolve(emptyPull)),
  };

  beforeEach(() => {
    db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
    clock = 1_000_000;
    online = true;
    pushes = 0;
    failing = false;
    runtime = new SyncRuntime({ db, server, now: () => clock, isOnline: () => online });
  });
  afterEach(async () => {
    runtime.stop();
    await db.delete();
  });

  it("un tour réussi envoie la file et note l'heure", async () => {
    await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });

    await runtime.syncNow();

    expect(pushes).toBe(1);
    expect(await db.outbox.count()).toBe(0);
    expect(runtime.getState()).toMatchObject({
      phase: "idle",
      failures: 0,
      lastError: null,
    });
    expect(runtime.getState().lastSyncAt).toBe(new Date(clock).toISOString());
  });

  it("hors ligne : rien n'est tenté, l'état le dit, la file est gardée", async () => {
    online = false;
    await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });

    await runtime.syncNow();
    await runtime.tick();

    expect(pushes).toBe(0);
    expect(runtime.getState().phase).toBe("offline");
    expect(await db.outbox.count()).toBe(1);
  });

  it("un échec réseau : attente 5 s, puis 30 s, 2 min, 10 min ; le tour suivant attend", async () => {
    await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });
    failing = true;

    await runtime.syncNow();
    expect(runtime.getState()).toMatchObject({ phase: "offline", failures: 1 });
    expect(runtime.getState().nextRetryAt).toBe(clock + 5_000);

    await runtime.tick();
    expect(pushes).toBe(1);

    clock += 5_000;
    await runtime.tick();
    expect(pushes).toBe(2);
    expect(runtime.getState().nextRetryAt).toBe(clock + 30_000);

    clock += 30_000;
    await runtime.tick();
    expect(runtime.getState().nextRetryAt).toBe(clock + 120_000);
    clock += 120_000;
    await runtime.tick();
    expect(runtime.getState().nextRetryAt).toBe(clock + 600_000);
    expect(await db.outbox.count()).toBe(1);
  });

  it("après un échec, un succès remet l'attente à zéro", async () => {
    await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });
    failing = true;
    await runtime.syncNow();
    failing = false;
    clock += 5_000;

    await runtime.tick();

    expect(runtime.getState()).toMatchObject({
      phase: "idle",
      failures: 0,
      nextRetryAt: null,
    });
    expect(await db.outbox.count()).toBe(0);
  });

  it("la veille n'envoie rien quand la file est vide, sauf pour le rafraîchissement de 5 minutes", async () => {
    const pull = vi.spyOn(server, "pull");
    await runtime.syncNow();
    pull.mockClear();

    clock += 60_000;
    await runtime.tick();
    expect(pull).not.toHaveBeenCalled();

    clock += PULL_EVERY_MS;
    await runtime.tick();
    expect(pull).toHaveBeenCalledTimes(1);
  });

  it("deux demandes en même temps ne font qu'un seul tour", async () => {
    await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });

    await Promise.all([runtime.syncNow(), runtime.syncNow(), runtime.tick()]);

    expect(pushes).toBe(1);
  });

  it("« Réessayer » renvoie aussi ce que le serveur avait refusé", async () => {
    const opId = await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });
    await db.outbox
      .where("opId")
      .equals(opId)
      .modify({ status: "rejected", lastError: "Refusée." });

    await runtime.retry();

    expect(pushes).toBe(1);
    expect(await db.outbox.count()).toBe(0);
  });

  it("le retour du réseau relance tout de suite, même en pleine attente", async () => {
    await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });
    failing = true;
    await runtime.syncNow();
    failing = false;
    runtime.start();

    window.dispatchEvent(new Event("online"));
    await vi.waitFor(async () => expect(await db.outbox.count()).toBe(0));
  });

  it("un abonné est prévenu des changements d'état", async () => {
    const listener = vi.fn();
    runtime.subscribe(listener);

    await runtime.syncNow();

    expect(listener).toHaveBeenCalled();
  });
});
