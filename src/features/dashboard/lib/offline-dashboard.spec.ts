import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { BoutiqueDb, type LocalSale } from "@/lib/offline/db";
import type { Dashboard } from "../api/schemas";
import { loadOfflineDashboard, saveDashboard } from "./offline-dashboard";

const now = new Date("2026-12-16T15:00:00.000Z");
const received = new Date("2026-12-16T10:00:00.000Z");

const server: Dashboard = {
  date: "2026-12-16",
  ventes: { nombre: 3, total: 90_000, credit: 0 },
  encaisse: 90_000,
  remboursements: 0,
  beneficeEstime: 20_000,
  depenses: 0,
  aSurveiller: { stockFaible: 1, epuises: 0, bientotPerimes: 0, ventesAVerifier: 0 },
  dernieresVentes: [],
};

function sale(id: string, occurredAt: string, extra: Partial<LocalSale> = {}): LocalSale {
  return {
    id,
    userId: "u1",
    occurredAt,
    customerId: null,
    customerNom: null,
    lignes: [],
    paiements: [{ moyen: "ESPECES", montant: 4_000 }],
    sousTotal: 5_000,
    remise: 0,
    total: 5_000,
    montantRegle: 4_000,
    monnaieRendue: 0,
    resteDu: 1_000,
    ...extra,
  };
}

let counter = 0;
const dbs: BoutiqueDb[] = [];
function newDb(): BoutiqueDb {
  const db = new BoutiqueDb(`dashboard-test-${++counter}`);
  dbs.push(db);
  return db;
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()));
});

describe("chiffres du jour hors ligne", () => {
  it("ajoute aux chiffres reçus les ventes faites depuis", async () => {
    const db = newDb();
    await saveDashboard(db, "u1", server, received);
    await db.sales.add(sale("apres", "2026-12-16T11:00:00.000Z"));
    const result = await loadOfflineDashboard(db, "u1", now);
    expect(result.ventes).toEqual({ nombre: 4, total: 95_000, credit: 1_000 });
    expect(result.encaisse).toBe(94_000);
    expect(result.beneficeEstime).toBe(20_000);
    expect(result.horsLigne).toEqual({ recuA: received.toISOString() });
  });

  it("ne compte pas deux fois une vente déjà connue du serveur", async () => {
    const db = newDb();
    await saveDashboard(db, "u1", server, received);
    await db.sales.add(sale("avant", "2026-12-16T09:00:00.000Z"));
    expect((await loadOfflineDashboard(db, "u1", now)).ventes.total).toBe(90_000);
  });

  it("compte une vente d'avant qui attend encore d'être envoyée", async () => {
    const db = newDb();
    await saveDashboard(db, "u1", server, received);
    await db.sales.add(sale("file", "2026-12-16T09:00:00.000Z"));
    await db.outbox.add({
      opId: "op1",
      type: "sale.create",
      entityId: "file",
      userId: "u1",
      deviceId: "d",
      occurredAt: "2026-12-16T09:00:00.000Z",
      payload: {},
      status: "pending",
      attempts: 0,
      lastError: null,
    });
    expect((await loadOfflineDashboard(db, "u1", now)).ventes.total).toBe(95_000);
  });

  it("ignore les ventes annulées", async () => {
    const db = newDb();
    await saveDashboard(db, "u1", server, received);
    await db.sales.add(
      sale("x", "2026-12-16T11:00:00.000Z", { annulee: { motif: "erreur", le: "" } }),
    );
    expect((await loadOfflineDashboard(db, "u1", now)).ventes.nombre).toBe(3);
  });

  it.each([
    ["d'hier", "u1", { ...server, date: "2026-12-15" }],
    ["d'un autre compte", "u2", server],
  ])("ne montre pas les chiffres %s", async (_label, owner, data) => {
    const db = newDb();
    await saveDashboard(db, owner, data, received);
    const result = await loadOfflineDashboard(db, "u1", now);
    expect(result.ventes.total).toBe(0);
    expect(result.horsLigne).toEqual({ recuA: null });
  });
});
