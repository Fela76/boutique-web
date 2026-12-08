import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BoutiqueDb, type LocalSale } from "./db";
import {
  cancelSaleLocally,
  discardRejected,
  queueCustomerPayment,
  queueStockCorrection,
} from "./offline-ops";
import { enqueue, nextBatch } from "./outbox";

const actor = { userId: "u1", deviceId: "d1" };
const sale: LocalSale = {
  id: "s1",
  userId: "u2",
  occurredAt: "2026-12-03T09:00:00.000Z",
  customerId: null,
  customerNom: null,
  lignes: [
    {
      productId: "p1",
      packagingId: null,
      nom: "Savon",
      libelle: "pièce",
      quantiteSaisie: 2,
      quantite: 2,
      prixUnitaire: 2_500,
      totalLigne: 5_000,
    },
  ],
  paiements: [{ moyen: "ESPECES", montant: 5_000 }],
  sousTotal: 5_000,
  remise: 0,
  total: 5_000,
  montantRegle: 5_000,
  monnaieRendue: 0,
  resteDu: 0,
};

describe("opérations de l'admin sans réseau", () => {
  let db: BoutiqueDb;
  beforeEach(async () => {
    db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
    await db.stock.put({ productId: "p1", quantite: 8 });
  });
  afterEach(async () => {
    await db.delete();
  });

  describe("annuler une vente de cet appareil (SYN-11)", () => {
    it("marque la vente annulée, remet le stock et met l'annulation en file après la vente", async () => {
      await db.sales.put(sale);
      await enqueue(db, {
        type: "sale.create",
        entityId: "s1",
        userId: "u2",
        deviceId: "d1",
        payload: {},
      });

      const outcome = await cancelSaleLocally(db, {
        saleId: "s1",
        motif: "Erreur de saisie",
        actor,
      });

      expect(outcome).toBe("cancelled");
      expect((await db.sales.get("s1"))?.annulee?.motif).toBe("Erreur de saisie");
      expect((await db.stock.get("p1"))?.quantite).toBe(10);
      expect((await nextBatch(db)).map((op) => op.type)).toEqual([
        "sale.create",
        "sale.cancel",
      ]);
      expect((await nextBatch(db))[1]).toMatchObject({
        entityId: "s1",
        userId: "u1",
        payload: { motif: "Erreur de saisie" },
      });
    });

    it("une vente d'un autre appareil (absente d'ici) ne peut pas être annulée hors ligne", async () => {
      expect(await cancelSaleLocally(db, { saleId: "zz", motif: "x", actor })).toBe(
        "unknown",
      );
      expect(await db.outbox.count()).toBe(0);
      expect((await db.stock.get("p1"))?.quantite).toBe(8);
    });

    it("une vente déjà annulée n'est pas annulée deux fois : le stock n'est remis qu'une fois", async () => {
      await db.sales.put(sale);

      await cancelSaleLocally(db, { saleId: "s1", motif: "Erreur", actor });
      const again = await cancelSaleLocally(db, { saleId: "s1", motif: "Erreur", actor });

      expect(again).toBe("alreadyCancelled");
      expect((await db.stock.get("p1"))?.quantite).toBe(10);
      expect(await db.outbox.count()).toBe(1);
    });
  });

  describe("rembourser une dette (SYN-12)", () => {
    it("met le remboursement en file avec un identifiant créé ici", async () => {
      const id = await queueCustomerPayment(db, {
        customerId: "c1",
        montant: 5_000,
        moyen: "ORANGE_MONEY",
        actor,
      });

      const [op] = await nextBatch(db);
      expect(op).toMatchObject({
        type: "customer.payment",
        entityId: "c1",
        userId: "u1",
        deviceId: "d1",
      });
      expect(op?.payload).toMatchObject({ id, montant: 5_000, moyen: "ORANGE_MONEY" });
    });
  });

  describe("corriger le stock (SYN-15)", () => {
    it("le stock local prend la quantité comptée et la correction part en file", async () => {
      const result = await queueStockCorrection(db, {
        productId: "p1",
        quantiteComptee: 5,
        motif: "COMPTAGE",
        actor,
      });

      expect(result.ecart).toBe(-3);
      expect((await db.stock.get("p1"))?.quantite).toBe(5);
      expect((await nextBatch(db))[0]).toMatchObject({
        type: "stock.correction",
        payload: { productId: "p1", quantiteComptee: 5, motif: "COMPTAGE" },
      });
    });
  });
});

describe("abandonner une opération refusée", () => {
  let db: BoutiqueDb;
  beforeEach(() => {
    db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
  });
  afterEach(async () => {
    await db.delete();
  });

  it("ne touche pas à une opération qui attend encore d'être envoyée", async () => {
    const opId = await enqueue(db, {
      type: "sale.create",
      entityId: "s1",
      userId: "u1",
      deviceId: "d1",
      payload: {},
    });

    expect(await discardRejected(db, { opId, motif: "Refusée" })).toBe(false);
    expect(await db.outbox.count()).toBe(1);
  });

  it("vente refusée : retirée de la file, marquée annulée, stock à recopier du serveur", async () => {
    await db.sales.put(sale);
    await db.meta.put({ key: "sync.cursor", value: "42" });
    const opId = await enqueue(db, {
      type: "sale.create",
      entityId: "s1",
      userId: "u1",
      deviceId: "d1",
      payload: {},
    });
    await db.outbox.where("opId").equals(opId).modify({ status: "rejected" });

    expect(await discardRejected(db, { opId, motif: "Refusée" })).toBe(true);

    expect(await db.outbox.count()).toBe(0);
    expect((await db.sales.get("s1"))?.annulee?.motif).toBe("Refusée");
    expect(await db.meta.get("sync.cursor")).toBeUndefined();
  });
});
