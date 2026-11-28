import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BoutiqueDb } from "./db";
import {
  enqueue,
  markDone,
  markFailed,
  nextBatch,
  pendingCount,
  retryDelayMs,
} from "./outbox";

const base = { userId: "u1", deviceId: "d1", payload: {} };

describe("outbox", () => {
  let db: BoutiqueDb;

  beforeEach(() => {
    db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await db.delete();
  });

  it("garde les opérations dans leur ordre de création", async () => {
    await enqueue(db, { ...base, type: "customer.create", entityId: "c1" });
    await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });
    const batch = await nextBatch(db);
    expect(batch.map((op) => op.type)).toEqual(["customer.create", "sale.create"]);
  });

  it("donne un opId unique à chaque opération", async () => {
    const a = await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });
    const b = await enqueue(db, { ...base, type: "sale.create", entityId: "s2" });
    expect(a).not.toBe(b);
  });

  it("retire les opérations acceptées", async () => {
    const opId = await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });
    await markDone(db, [opId]);
    expect(await pendingCount(db)).toBe(0);
  });

  it("garde une opération en erreur avec son message", async () => {
    const opId = await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });
    await markFailed(db, opId, "Compte désactivé");
    const [op] = await nextBatch(db);
    expect(op?.status).toBe("error");
    expect(op?.attempts).toBe(1);
    expect(op?.lastError).toBe("Compte désactivé");
  });

  it("annule tout si la transaction échoue (vente + opération)", async () => {
    await expect(
      db.transaction("rw", db.customers, db.outbox, async () => {
        await db.customers.add({ id: "c1", nom: "Mariam", telephone: null });
        await enqueue(db, { ...base, type: "customer.create", entityId: "c1" });
        throw new Error("échec simulé");
      }),
    ).rejects.toThrow("échec simulé");
    expect(await db.customers.count()).toBe(0);
    expect(await pendingCount(db)).toBe(0);
  });

  it("espace les nouvelles tentatives", () => {
    expect(retryDelayMs(0)).toBe(5_000);
    expect(retryDelayMs(2)).toBe(120_000);
    expect(retryDelayMs(9)).toBe(600_000);
  });
});
