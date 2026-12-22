import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BoutiqueDb } from "@/lib/offline/db";
import type { CartLine } from "./cart";
import { recordSale, SaleRefusedError, type SaleDraft } from "./record-sale";

const savon: CartLine = {
  key: "p1",
  productId: "p1",
  packagingId: null,
  nom: "Savon Lux",
  libelle: "pièce",
  quantiteBase: 1,
  decimal: false,
  quantiteSaisie: 3,
  prixUnitaire: 2_500,
  prixMin: null,
  tarif: "DETAIL",
  minimums: { DETAIL: null, GROS: null },
  tarifChoisi: false,
  cout: null,
};
const carton: CartLine = {
  key: "p1|c1",
  productId: "p1",
  packagingId: "c1",
  nom: "Savon Lux",
  libelle: "Carton de 24",
  quantiteBase: 24,
  decimal: false,
  quantiteSaisie: 2,
  prixUnitaire: 58_000,
  prixMin: null,
  tarif: "DETAIL",
  minimums: { DETAIL: null, GROS: null },
  tarifChoisi: false,
  cout: null,
};
const base: Omit<SaleDraft, "lignes" | "paiements"> = {
  userId: "u1",
  deviceId: "d1",
  customer: null,
  remise: 0,
};

describe("recordSale", () => {
  let db: BoutiqueDb;

  beforeEach(async () => {
    db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
    await db.stock.put({ productId: "p1", quantite: 100 });
  });
  afterEach(async () => {
    await db.delete();
  });

  it("écrit la vente, baisse le stock et met l'opération en file, ensemble", async () => {
    const sale = await recordSale(db, {
      ...base,
      lignes: [savon],
      paiements: [{ moyen: "ESPECES", montant: 7_500 }],
    });

    expect(sale).toMatchObject({ total: 7_500, resteDu: 0, monnaieRendue: 0 });
    expect(await db.sales.get(sale.id)).toMatchObject({ total: 7_500 });
    expect((await db.stock.get("p1"))?.quantite).toBe(97);
    const ops = await db.outbox.toArray();
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({
      type: "sale.create",
      entityId: sale.id,
      userId: "u1",
      deviceId: "d1",
      status: "pending",
    });
  });

  it("l'opération a le format de POST /sales, sans prix ni total", async () => {
    const sale = await recordSale(db, {
      ...base,
      lignes: [savon, carton],
      paiements: [{ moyen: "ESPECES", montant: 123_500 }],
      especesDonnees: 125_000,
    });

    const payload = (await db.outbox.toArray())[0]?.payload;
    expect(payload).toEqual({
      id: sale.id,
      lignes: [
        { productId: "p1", quantiteSaisie: 3, prixUnitaire: 2_500, tarif: "DETAIL" },
        {
          productId: "p1",
          packagingId: "c1",
          quantiteSaisie: 2,
          prixUnitaire: 58_000,
          tarif: "DETAIL",
        },
      ],
      paiements: [{ moyen: "ESPECES", montant: 123_500 }],
      especesDonnees: 125_000,
      occurredAt: sale.occurredAt,
    });
    expect(sale.monnaieRendue).toBe(1_500);
  });

  describe("numéro de reçu de l'appareil", () => {
    const cash = [{ moyen: "ESPECES" as const, montant: 7_500 }];

    it("numérote chaque vente avec le code de l'appareil, sans réseau : A1-000001, A1-000002", async () => {
      const first = await recordSale(db, {
        ...base,
        deviceCode: "A1",
        lignes: [savon],
        paiements: cash,
      });
      const second = await recordSale(db, {
        ...base,
        deviceCode: "A1",
        lignes: [savon],
        paiements: cash,
      });
      expect(first.numero).toBe("A1-000001");
      expect(second.numero).toBe("A1-000002");
      expect((await db.sales.get(first.id))?.numero).toBe("A1-000001");
    });

    it("le numéro part avec l'opération : le serveur peut le vérifier", async () => {
      const sale = await recordSale(db, {
        ...base,
        deviceCode: "A2",
        lignes: [savon],
        paiements: cash,
      });
      const payload = (await db.outbox.toArray())[0]?.payload;
      expect(payload).toMatchObject({ id: sale.id, numero: "A2-000001" });
    });

    it("repart du dernier numéro connu du serveur quand le compteur local est en retard", async () => {
      await db.meta.put({ key: "receipt-server:A1", value: "41" });
      const sale = await recordSale(db, {
        ...base,
        deviceCode: "A1",
        lignes: [savon],
        paiements: cash,
      });
      expect(sale.numero).toBe("A1-000042");
    });

    it("sans code d'appareil : pas de numéro local (reçu provisoire), la vente est faite", async () => {
      const sale = await recordSale(db, { ...base, lignes: [savon], paiements: cash });
      expect(sale.numero).toBeUndefined();
      expect((await db.outbox.toArray())[0]?.payload).not.toHaveProperty("numero");
    });

    it("une vente refusée ne consomme aucun numéro", async () => {
      await recordSale(db, {
        ...base,
        deviceCode: "A1",
        lignes: [],
        paiements: cash,
      }).catch(() => undefined);
      const sale = await recordSale(db, {
        ...base,
        deviceCode: "A1",
        lignes: [savon],
        paiements: cash,
      });
      expect(sale.numero).toBe("A1-000001");
    });
  });

  it("2 cartons de 24 font sortir 48 pièces", async () => {
    await recordSale(db, {
      ...base,
      lignes: [carton],
      paiements: [{ moyen: "ESPECES", montant: 116_000 }],
    });

    expect((await db.stock.get("p1"))?.quantite).toBe(52);
  });

  it("le stock peut devenir négatif (RG-12)", async () => {
    await db.stock.put({ productId: "p1", quantite: 1 });

    await recordSale(db, {
      ...base,
      lignes: [savon],
      paiements: [{ moyen: "ESPECES", montant: 7_500 }],
    });

    expect((await db.stock.get("p1"))?.quantite).toBe(-2);
  });

  it("à crédit avec un client : le reste dû est gardé et le client part dans l'opération", async () => {
    const sale = await recordSale(db, {
      ...base,
      customer: { id: "k1", nom: "Mariam" },
      lignes: [savon],
      paiements: [{ moyen: "ESPECES", montant: 2_500 }],
    });

    expect(sale).toMatchObject({ resteDu: 5_000, customerNom: "Mariam" });
    expect((await db.outbox.toArray())[0]?.payload).toMatchObject({ customerId: "k1" });
  });

  it("à crédit sans client : refusé, rien n'est écrit", async () => {
    await expect(
      recordSale(db, {
        ...base,
        lignes: [savon],
        paiements: [{ moyen: "ESPECES", montant: 2_500 }],
      }),
    ).rejects.toMatchObject({ reason: "customerRequired" });

    expect(await db.sales.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
    expect((await db.stock.get("p1"))?.quantite).toBe(100);
  });

  it("panier vide ou paiements au-dessus du total : refusé", async () => {
    await expect(
      recordSale(db, { ...base, lignes: [], paiements: [] }),
    ).rejects.toBeInstanceOf(SaleRefusedError);
    await expect(
      recordSale(db, {
        ...base,
        lignes: [savon],
        paiements: [{ moyen: "ESPECES", montant: 9_000 }],
      }),
    ).rejects.toMatchObject({ reason: "invalid" });
    expect(await db.outbox.count()).toBe(0);
  });

  it("une panne au milieu n'écrit rien (une seule transaction)", async () => {
    const failure = vi.spyOn(db.outbox, "add").mockRejectedValue(new Error("panne"));

    await expect(
      recordSale(db, {
        ...base,
        lignes: [savon],
        paiements: [{ moyen: "ESPECES", montant: 7_500 }],
      }),
    ).rejects.toThrow("panne");
    failure.mockRestore();

    expect(await db.sales.count()).toBe(0);
    expect((await db.stock.get("p1"))?.quantite).toBe(100);
  });
});
