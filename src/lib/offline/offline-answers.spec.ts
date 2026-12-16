import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { getDb } from "./db";
import { answerFromCopies, copyDirectory } from "./directories";
import { enqueue } from "./outbox";
import { withPending } from "./pending-overlay";
import { keepRead } from "./read-cache";

const person = (id: string, nom: string, dette = 0, actif = true) => ({
  id,
  nom,
  telephone: id === "c2" ? "+224 622 11 22 33" : null,
  quartier: null,
  actif,
  dette,
});
const everyone = [person("c1", "Fanta"), person("c2", "Mamadou Bâ", 9_000)];
const read = (query: Record<string, unknown>) =>
  Promise.resolve({
    data: query.actif === true ? everyone : [person("c3", "Ancien", 0, false)],
    meta: { totalPages: 1 },
  });

afterEach(async () => {
  const db = getDb();
  await Promise.all([
    db.reads.clear(),
    db.outbox.clear(),
    db.sales.clear(),
    db.customers.clear(),
  ]);
});

const ids = (answer: { payload: unknown } | null) =>
  (answer?.payload as { data: { id: string }[] }).data.map((r) => r.id);

describe("answerFromCopies", () => {
  it.each([
    ["sans accent ni majuscule", "search=mamadou%20ba", ["c2"]],
    ["par le téléphone", "search=622%2011", ["c2"]],
    ["les désactivés à part", "actif=false", ["c3"]],
    ["avec dette seulement", "actif=true&avecDette=true", ["c2"]],
    ["tri par dette", "actif=true&sortBy=dette&sortOrder=desc", ["c2", "c1"]],
    ["page 2", "actif=true&limit=1&page=2&sortBy=nom&sortOrder=asc", ["c2"]],
  ])("cherche dans l'annuaire : %s", async (_label, query, expected) => {
    await copyDirectory("/customers", read);
    expect(ids(await answerFromCopies(`/customers?${query}`))).toEqual(expected);
  });

  it("ouvre la fiche d'un client jamais ouverte", async () => {
    await copyDirectory("/customers", read);
    expect(await answerFromCopies("/customers/c2?")).toMatchObject({
      payload: { data: { nom: "Mamadou Bâ", ventesRecentes: [], paiements: [] } },
    });
  });

  it("retrouve une dépense dans une liste gardée", async () => {
    await keepRead("/expenses?page=1", { data: [{ id: "d1", montant: 500 }] });
    expect(await answerFromCopies("/expenses/d1?")).toEqual({
      payload: { success: true, data: { id: "d1", montant: 500 } },
    });
  });

  it("les achats d'un fournisseur, depuis la liste des achats", async () => {
    await keepRead("/purchases?page=1", {
      data: [
        { id: "a1", fournisseur: { id: "f1" } },
        { id: "a2", fournisseur: { id: "f2" } },
      ],
    });
    expect(ids(await answerFromCopies("/purchases?supplierId=f1"))).toEqual(["a1"]);
  });

  it("rien de gardé : null", async () => {
    expect(await answerFromCopies("/customers?search=x")).toBeNull();
    expect(await answerFromCopies("/purchases/a9?")).toBeNull();
  });
});

describe("withPending", () => {
  const who = { userId: "u1", deviceId: "d1" };
  const pay = () =>
    enqueue(getDb(), {
      ...who,
      type: "customer.payment",
      entityId: "c2",
      payload: {
        id: "pay1",
        montant: 4_000,
        moyen: "ESPECES",
        occurredAt: "2026-12-16T10:00:00Z",
      },
    });

  it("rien en attente : la réponse ne change pas", async () => {
    const payload = { data: everyone };
    expect(await withPending("/customers?page=1", payload)).toEqual(payload);
  });

  it("un remboursement en attente baisse la dette dans la liste", async () => {
    await pay();
    expect(await withPending("/customers?page=1", { data: everyone })).toMatchObject({
      data: [
        { id: "c1", dette: 0 },
        { id: "c2", dette: 5_000, enAttente: true },
      ],
    });
  });

  it("et sur la fiche, avec le remboursement dans l'historique", async () => {
    await pay();
    const fiche = { data: { ...everyone[1], paiements: [] } };
    expect(await withPending("/customers/c2?", fiche)).toMatchObject({
      data: {
        dette: 5_000,
        paiements: [{ id: "pay1", montant: 4_000, enAttente: true }],
      },
    });
  });

  it("un remboursement que le serveur connaît déjà n'est pas compté deux fois", async () => {
    await pay();
    const fiche = { data: { id: "c2", dette: 5_000, paiements: [{ id: "pay1" }] } };
    expect(await withPending("/customers/c2?", fiche)).toMatchObject({
      data: { dette: 5_000, paiements: [{ id: "pay1" }] },
    });
  });

  it("un client créé sans réseau apparaît en tête de liste", async () => {
    await getDb().customers.add({ id: "n1", nom: "Aïssatou", telephone: null });
    await enqueue(getDb(), {
      ...who,
      type: "customer.create",
      entityId: "n1",
      payload: {},
    });
    expect(await withPending("/customers?page=1", { data: everyone })).toMatchObject({
      data: [{ id: "n1", enAttente: true }, { id: "c1" }, { id: "c2" }],
    });
  });

  it("une dépense en attente : dans la liste et dans le total de sa période", async () => {
    await enqueue(getDb(), {
      ...who,
      type: "expense.create",
      entityId: "e1",
      payload: {
        categoryId: "k1",
        montant: 25_000,
        moyen: "ESPECES",
        date: "2026-12-16",
      },
    });
    const periode = "from=2026-12-01&to=2026-12-31";
    expect(await withPending(`/expenses?${periode}`, { data: [] })).toMatchObject({
      data: [{ id: "e1", montant: 25_000, enAttente: true }],
    });
    expect(
      await withPending(`/expenses/summary?${periode}`, {
        data: { total: 1_000, nombre: 1, parCategorie: [] },
      }),
    ).toMatchObject({ data: { total: 26_000, nombre: 2 } });
    expect(
      await withPending("/expenses?from=2026-11-01&to=2026-11-30", { data: [] }),
    ).toEqual({ data: [] });
  });
});
