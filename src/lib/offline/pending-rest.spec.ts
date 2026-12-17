import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "./db";
import { withPendingAdmin } from "./pending-admin";
import { answerFromPendingExpenses, withPendingExpenses } from "./pending-expenses";
import {
  draftValidation,
  localInventory,
  openDraft,
  setDraftCount,
  startDraft,
  withPendingInventories,
} from "./pending-inventories";
import { queueOperation, type Operation } from "./send-or-queue";
import { SHOP_SETTINGS } from "./shop-settings-key";

const author = { id: "u1", deviceId: null };
const queue = (op: Operation) => queueOperation(op, author);

type Answer = { data: unknown };
const query = (text = "") => new URLSearchParams(text);
const dataOf = (answer: unknown): unknown => (answer as Answer).data;

beforeEach(async () => {
  const db = getDb();
  await Promise.all(db.tables.map((table) => table.clear()));
  await db.units.put({ id: "u-kg", nom: "kg", decimale: true, actif: true });
  await db.products.put({
    id: "p-riz",
    nom: "Riz",
    unitId: "u-kg",
    categoryId: null,
    supplierId: null,
    prixVente: 9000,
    prixAchat: 7000,
    seuilAlerte: 0,
    codeBarres: null,
    actif: true,
  });
  await db.stock.put({ productId: "p-riz", quantite: 43 });
});

describe("dépenses modifiées ou annulées sans Internet", () => {
  const gas = {
    id: "e1",
    categoryId: "c1",
    categorie: "Transport",
    montant: 50_000,
    moyen: "ESPECES",
    date: "2026-12-10",
    description: null,
    annulation: null,
  };
  const summary = {
    success: true,
    data: {
      total: 80_000,
      nombre: 2,
      parCategorie: [
        { categoryId: "c1", categorie: "Transport", total: 80_000, nombre: 2 },
      ],
    },
  };

  it("un nouveau montant change la liste et le total", async () => {
    await queue({
      type: "expense.update",
      entityId: "e1",
      payload: { montant: 60_000, avant: { montant: 50_000 } },
      local: { avant: gas },
    });

    const list = await withPendingExpenses("/expenses", query(), { data: [gas] });
    expect(dataOf(list)).toMatchObject([{ montant: 60_000, enAttente: true }]);
    const totals = await withPendingExpenses("/expenses/summary", query(), summary);
    expect(dataOf(totals)).toMatchObject({ total: 90_000, nombre: 2 });
  });

  it("une dépense annulée est marquée et sort du total", async () => {
    await queue({
      type: "expense.cancel",
      entityId: "e1",
      payload: { motif: "Erreur" },
      local: { avant: gas },
    });

    const detail = await withPendingExpenses("/expenses/e1", query(), { data: gas });
    expect(dataOf(detail)).toMatchObject({ annulation: { motif: "Erreur" } });
    const totals = await withPendingExpenses("/expenses/summary", query(), summary);
    expect(dataOf(totals)).toMatchObject({ total: 30_000, nombre: 1 });
  });

  it("modifiée puis annulée, elle ne sort du total qu'une fois", async () => {
    await queue({
      type: "expense.update",
      entityId: "e1",
      payload: { montant: 60_000 },
      local: { avant: gas },
    });
    await queue({
      type: "expense.cancel",
      entityId: "e1",
      payload: { motif: "Erreur" },
      local: { avant: { ...gas, montant: 60_000 } },
    });

    const totals = await withPendingExpenses("/expenses/summary", query(), summary);
    expect(dataOf(totals)).toMatchObject({ total: 30_000, nombre: 1 });
  });

  it("une dépense saisie puis corrigée sans réseau s'ouvre avec le bon montant", async () => {
    await queue({
      type: "expense.create",
      entityId: "e2",
      payload: {
        categoryId: "c1",
        montant: 10_000,
        moyen: "ESPECES",
        date: "2026-12-11",
      },
    });
    await queue({ type: "expense.update", entityId: "e2", payload: { montant: 12_000 } });

    const found = await answerFromPendingExpenses("/expenses/e2?");
    expect(found?.payload).toMatchObject({ data: { montant: 12_000 } });
    const totals = await withPendingExpenses("/expenses/summary", query(), summary);
    expect(dataOf(totals)).toMatchObject({ total: 92_000, nombre: 3 });
  });
});

describe("gestes d'administration sans Internet", () => {
  it("un mouvement annulé remet le stock et ne s'annule pas deux fois", async () => {
    await queue({
      type: "stock.reverse",
      entityId: "m1",
      payload: { motif: "Erreur" },
      local: { stock: [{ productId: "p-riz", quantite: 5 }] },
    });

    expect((await getDb().stock.get("p-riz"))?.quantite).toBe(48);
    const detail = await withPendingAdmin("/stock/movements/m1", query(), {
      data: { id: "m1", annulable: true },
    });
    expect(dataOf(detail)).toMatchObject({ annulable: false, enAttente: true });
  });

  it("une vente traitée quitte « À vérifier » et le compteur baisse", async () => {
    await queue({
      type: "anomaly.resolve",
      entityId: "a1",
      payload: { action: "ACCEPTER" },
      local: { stock: [] },
    });

    const list = await withPendingAdmin("/anomalies", query("resolu=false"), {
      data: [{ id: "a1" }, { id: "a2" }],
    });
    expect(dataOf(list)).toEqual([{ id: "a2" }]);
    const count = await withPendingAdmin("/anomalies/summary", query(), {
      data: { aVerifier: 2 },
    });
    expect(dataOf(count)).toEqual({ aVerifier: 1 });
  });

  it("le plafond de remise vaut tout de suite à la caisse et dans les réglages", async () => {
    await getDb().meta.put({
      key: SHOP_SETTINGS,
      value: JSON.stringify({ nom: "Boutik", plafondRemisePct: 5 }),
    });
    await queue({
      type: "boutique.update",
      entityId: "b1",
      payload: { plafondRemisePct: 10, avant: { plafondRemisePct: 5 } },
    });

    expect(JSON.parse((await getDb().meta.get(SHOP_SETTINGS))?.value ?? "{}")).toEqual({
      nom: "Boutik",
      plafondRemisePct: 10,
    });
    const answer = await withPendingAdmin("/boutique", query(), {
      data: { id: "b1", plafondRemisePct: 5 },
    });
    expect(dataOf(answer)).toEqual({ id: "b1", plafondRemisePct: 10 });
  });
});

describe("inventaire sans Internet", () => {
  it("commencé sur l'appareil, il calcule l'écart et apparaît dans la liste", async () => {
    const draft = await startDraft();
    await setDraftCount("p-riz", 40);

    expect(await openDraft()).toMatchObject({
      id: draft.id,
      produits: 1,
      nbEcarts: 1,
      totalEcart: -21_000,
    });
    const list = await withPendingInventories("/inventories", query(), { data: [] });
    expect(dataOf(list)).toMatchObject([{ id: draft.id, statut: "EN_COURS" }]);
  });

  it("recompter un produit remplace son comptage", async () => {
    await startDraft();
    await setDraftCount("p-riz", 40);
    await setDraftCount("p-riz", 41);

    expect((await openDraft())?.lignes).toMatchObject([
      { quantiteComptee: 41, ecart: -2 },
    ]);
  });

  it("sa validation envoie chaque comptage avec son heure et ajuste le stock", async () => {
    const draft = await startDraft();
    await setDraftCount("p-riz", 40);
    const validation = await draftValidation();
    if (validation === null) throw new Error("pas de brouillon");

    expect(validation.operation.payload).toEqual({
      lignes: [{ productId: "p-riz", quantiteComptee: 40, compteLe: expect.any(String) }],
    });
    await queue(validation.operation);
    await getDb().meta.clear();

    expect((await getDb().stock.get("p-riz"))?.quantite).toBe(40);
    expect(await localInventory(draft.id)).toMatchObject({
      statut: "VALIDE",
      produits: 1,
    });
  });

  it("une session du serveur montre les comptages et la validation en attente", async () => {
    const line = {
      productId: "p-riz",
      nom: "Riz",
      imageUrl: null,
      categorie: null,
      unite: "kg",
      decimale: true,
      quantiteTheorique: 43,
      quantiteComptee: 40,
      ecart: -3,
      valeurEcart: -21_000,
    };
    await queue({
      type: "inventory.count",
      entityId: "i1",
      payload: { productId: "p-riz", quantiteComptee: 40 },
      local: { line },
    });
    const server = { data: { id: "i1", statut: "EN_COURS", lignes: [] } };
    const counted = await withPendingInventories("/inventories/i1", query(), server);
    expect(dataOf(counted)).toMatchObject({ produits: 1, totalEcart: -21_000 });

    await queue({
      type: "inventory.validate",
      entityId: "i1",
      payload: {},
      local: { stock: [{ productId: "p-riz", quantite: -3 }] },
    });
    const validated = await withPendingInventories("/inventories/i1", query(), server);
    expect(dataOf(validated)).toMatchObject({ statut: "VALIDE" });
    expect((await getDb().stock.get("p-riz"))?.quantite).toBe(40);
  });
});
