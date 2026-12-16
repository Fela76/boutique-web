import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { getDb } from "./db";
import { enqueue } from "./outbox";
import { withPending } from "./pending-overlay";
import { answerFromPending } from "./pending-stock";
import { stockDeltas } from "./stock-effects";

const who = { userId: "u1", deviceId: "d1" };
const detail = {
  id: "a1",
  fournisseur: { id: "s1", nom: "Madina" },
  totalMarchandise: 20_000,
  paye: 0,
  resteDu: 20_000,
  statutPaiement: "NON_PAYE",
  statutReception: "EN_ATTENTE",
  lignes: [{ id: "l1", productId: "p1", quantite: 10, quantiteRecue: 0 }],
  paiements: [],
};
const create = () =>
  enqueue(getDb(), {
    ...who,
    type: "purchase.create",
    entityId: "a1",
    payload: {},
    local: { detail },
  });
const pay = () =>
  enqueue(getDb(), {
    ...who,
    type: "purchase.payment",
    entityId: "a1",
    payload: { montant: 5_000, moyen: "ESPECES" },
    local: { supplierId: "s1" },
  });
const receive = () =>
  enqueue(getDb(), {
    ...who,
    type: "purchase.receive",
    entityId: "a1",
    payload: {},
    local: { lignes: [{ purchaseItemId: "l1", productId: "p1", quantite: 10 }] },
  });

/** Ce que l'écran reçoit sans réseau pour un achat créé sur l'appareil. */
async function read(key: string): Promise<unknown> {
  const answer = await answerFromPending(key);
  return withPending(key, answer?.payload);
}

describe("stock et achats en attente", () => {
  afterEach(() => getDb().outbox.clear());

  it("un achat créé sur l'appareil a sa fiche", async () => {
    await create();
    expect(await read("/purchases/a1?")).toMatchObject({
      data: { id: "a1", resteDu: 20_000, enAttente: true },
    });
  });

  it("un paiement sur cet achat n'est compté qu'une fois", async () => {
    await create();
    await pay();
    expect(await read("/purchases/a1?")).toMatchObject({
      data: { paye: 5_000, resteDu: 15_000, statutPaiement: "PARTIEL" },
    });
  });

  it("sa réception le marque reçu", async () => {
    await create();
    await receive();
    expect(await read("/purchases/a1?")).toMatchObject({
      data: { statutReception: "RECU", lignes: [{ quantiteRecue: 10 }] },
    });
  });

  it("il apparaît en tête de la liste, paiement compris", async () => {
    await create();
    await pay();
    const list = { success: true, data: [], meta: {} };
    expect(await withPending("/purchases?page=1", list)).toMatchObject({
      data: [{ id: "a1", resteDu: 15_000 }],
    });
  });

  it("la dette du fournisseur compte l'achat, moins les paiements", async () => {
    await create();
    await pay();
    await enqueue(getDb(), {
      ...who,
      type: "supplier.payment",
      entityId: "s1",
      payload: { montant: 25_000, moyen: "ESPECES" },
    });
    const fiche = { success: true, data: { id: "s1", dette: 40_000 } };
    expect(await withPending("/suppliers/s1?", fiche)).toMatchObject({
      data: { dette: 30_000, enAttente: true },
    });
  });

  it("une sortie apparaît dans les mouvements et retire du stock", async () => {
    await enqueue(getDb(), {
      ...who,
      type: "stock.exit",
      entityId: "p1",
      payload: { productId: "p1", quantite: 3 },
      local: { movement: { id: "m1" } },
    });
    const empty = { success: true, data: [], meta: {} };
    expect(await withPending("/stock/movements?page=1", empty)).toMatchObject({
      data: [{ id: "m1", enAttente: true }],
    });
    const stock = { success: true, data: [{ productId: "p1", stock: 40 }] };
    expect(await withPending("/stock?", stock)).toMatchObject({
      data: [{ stock: 37 }],
    });
  });

  it("seul un achat déjà arrivé fait monter le stock à sa création", () => {
    const op = (statutReception: string) => ({
      type: "purchase.create",
      local: { detail: { ...detail, statutReception } },
    });
    expect(stockDeltas([op("EN_ATTENTE")]).size).toBe(0);
    expect(stockDeltas([op("RECU")]).get("p1")).toBe(10);
  });
});
