import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { BoutiqueDb } from "./db";
import { enqueue } from "./outbox";
import {
  CATALOG_SYNCED_AT,
  pullChanges,
  pushPending,
  SHOP_SETTINGS,
  SYNC_CURSOR,
  syncOnce,
  type SyncApi,
} from "./sync-engine";
import type { Pull, PushResponse } from "./sync-schemas";

const base = { userId: "u1", deviceId: "d1" };

const emptyPull = (over: Partial<Pull> = {}): Pull => ({
  cursor: "0",
  hasMore: false,
  boutique: { nom: "Chez Fodé", adresse: null, telephone: null, plafondRemisePct: 5 },
  produits: [],
  conditionnements: [],
  categories: [],
  unites: [],
  clients: [],
  stocks: [],
  supprimes: [],
  ...over,
});

const product = (id: string, extra: object = {}) => ({
  id,
  nom: id,
  categoryId: null,
  unitId: "u",
  supplierId: null,
  prixVente: 2_500,
  prixMin: null,
  prixMinGros: null,
  seuilAlerte: 5,
  codeBarres: null,
  actif: true,
  ...extra,
});

function server(overrides: Partial<SyncApi> = {}): SyncApi & {
  pushed: unknown[][];
  pulled: string[];
} {
  const pushed: unknown[][] = [];
  const pulled: string[] = [];
  return {
    pushed,
    pulled,
    push:
      overrides.push ??
      ((operations) => {
        pushed.push(operations);
        return Promise.resolve<PushResponse>({
          resultats: (operations as { opId: string }[]).map((op) => ({
            opId: op.opId,
            statut: "APPLIQUEE",
            erreur: null,
            code: null,
          })),
        });
      }),
    pull:
      overrides.pull ??
      ((since) => {
        pulled.push(since);
        return Promise.resolve(emptyPull());
      }),
  };
}

describe("moteur de synchronisation", () => {
  let db: BoutiqueDb;
  beforeEach(() => {
    db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
  });
  afterEach(async () => {
    await db.delete();
  });

  describe("envoi", () => {
    it("envoie la file dans l'ordre et retire ce que le serveur a accepté", async () => {
      await enqueue(db, {
        ...base,
        type: "customer.create",
        entityId: "c1",
        payload: { nom: "A" },
      });
      await enqueue(db, { ...base, type: "sale.create", entityId: "s1", payload: {} });
      const api = server();

      const summary = await pushPending(db, api);

      expect(api.pushed[0]).toEqual([
        expect.objectContaining({
          type: "customer.create",
          entityId: "c1",
          userId: "u1",
        }),
        expect.objectContaining({ type: "sale.create", entityId: "s1", userId: "u1" }),
      ]);
      expect(summary).toMatchObject({ sent: 2, done: 2, rejected: 0, incomplete: false });
      expect(await db.outbox.count()).toBe(0);
    });

    it("le numéro de reçu donné par le serveur remplace celui de l'appareil quand il était déjà pris", async () => {
      await db.sales.put({
        id: "s1",
        numero: "A1-000007",
        userId: "u1",
        occurredAt: "2026-12-22T10:00:00.000Z",
        customerId: null,
        customerNom: null,
        lignes: [],
        paiements: [],
        sousTotal: 0,
        remise: 0,
        total: 0,
        montantRegle: 0,
        monnaieRendue: 0,
        resteDu: 0,
      });
      await enqueue(db, { ...base, type: "sale.create", entityId: "s1", payload: {} });
      const api = server({
        push: (ops) =>
          Promise.resolve({
            resultats: (ops as { opId: string }[]).map((op) => ({
              opId: op.opId,
              statut: "APPLIQUEE" as const,
              erreur: null,
              code: null,
              numero: "A1-000009",
            })),
          }),
      });

      await pushPending(db, api);

      expect((await db.sales.get("s1"))?.numero).toBe("A1-000009");
    });

    it("une file vide n'appelle pas le serveur", async () => {
      const api = server();

      await pushPending(db, api);

      expect(api.pushed).toEqual([]);
    });

    it("« à vérifier » quitte la file (le serveur a la vente) et est compté à part", async () => {
      await enqueue(db, { ...base, type: "sale.create", entityId: "s1", payload: {} });
      const api = server({
        push: (ops) =>
          Promise.resolve({
            resultats: (ops as { opId: string }[]).map((o) => ({
              opId: o.opId,
              statut: "A_VERIFIER" as const,
              erreur: null,
              code: null,
            })),
          }),
      });

      const summary = await pushPending(db, api);

      expect(summary).toMatchObject({ toCheck: 1, done: 0 });
      expect(await db.outbox.count()).toBe(0);
    });

    it("un refus reste dans la file avec son motif et n'est plus renvoyé seul", async () => {
      const opId = await enqueue(db, {
        ...base,
        type: "sale.create",
        entityId: "s1",
        payload: {},
      });
      const api = server({
        push: () =>
          Promise.resolve({
            resultats: [
              { opId, statut: "REJETEE", erreur: "Produit désactivé.", code: null },
            ],
          }),
      });

      const summary = await pushPending(db, api);
      const again = await pushPending(db, server());

      expect(summary.rejected).toBe(1);
      const [op] = await db.outbox.toArray();
      expect(op).toMatchObject({ status: "rejected", lastError: "Produit désactivé." });
      expect(again.sent).toBe(0);
    });

    it("« en attente » reste dans la file et arrête l'envoi (à renvoyer plus tard)", async () => {
      const opId = await enqueue(db, {
        ...base,
        type: "sale.create",
        entityId: "s1",
        payload: {},
      });
      const api = server({
        push: () =>
          Promise.resolve({
            resultats: [{ opId, statut: "EN_ATTENTE", erreur: "En cours.", code: null }],
          }),
      });

      const summary = await pushPending(db, api);

      expect(summary.incomplete).toBe(true);
      expect((await db.outbox.toArray())[0]?.status).toBe("error");
    });

    it("une coupure réseau garde tout dans la file et remonte l'erreur", async () => {
      await enqueue(db, { ...base, type: "sale.create", entityId: "s1", payload: {} });
      const api = server({
        push: () =>
          Promise.reject(
            new ApiError({ status: 0, code: "NETWORK", message: "Pas de connexion." }),
          ),
      });

      await expect(pushPending(db, api)).rejects.toMatchObject({ code: "NETWORK" });

      expect(await db.outbox.count()).toBe(1);
      expect((await db.outbox.toArray())[0]?.attempts).toBe(1);
    });

    it("après une réponse perdue, tout le stock sera redemandé au serveur", async () => {
      await enqueue(db, { ...base, type: "sale.create", entityId: "s1", payload: {} });
      const lost = server({ push: () => Promise.reject(new Error("réponse perdue")) });
      await expect(pushPending(db, lost)).rejects.toThrow();
      // Entre-temps, une réception a pu compter la vente deux fois et avancer le curseur.
      await db.meta.put({ key: SYNC_CURSOR, value: "42" });

      await pushPending(db, server());

      expect(await db.meta.get(SYNC_CURSOR)).toBeUndefined();
    });

    it("un envoi sans histoire garde le curseur : rien à retélécharger", async () => {
      await enqueue(db, { ...base, type: "sale.create", entityId: "s1", payload: {} });
      await db.meta.put({ key: SYNC_CURSOR, value: "42" });

      await pushPending(db, server());

      expect((await db.meta.get(SYNC_CURSOR))?.value).toBe("42");
    });

    it("plus de 100 opérations : plusieurs envois, dans l'ordre, sans perte", async () => {
      for (let i = 0; i < 230; i += 1) {
        await enqueue(db, {
          ...base,
          type: "sale.create",
          entityId: `s${i}`,
          payload: {},
        });
      }
      const api = server();

      const summary = await pushPending(db, api);

      expect(api.pushed.map((batch) => batch.length)).toEqual([100, 100, 30]);
      expect(summary.done).toBe(230);
      expect(await db.outbox.count()).toBe(0);
    });
  });

  describe("réception", () => {
    it("retient le dernier numéro de reçu connu du serveur pour cet appareil (compteur local)", async () => {
      const api = server({
        pull: () =>
          Promise.resolve(
            emptyPull({
              appareil: { id: "d1", code: "A1", nom: "Téléphone", dernierNumero: 41 },
            }),
          ),
      });

      await pullChanges(db, api);

      expect((await db.meta.get("receipt-server:A1"))?.value).toBe("41");
    });

    it("copie le catalogue, retient le curseur, les réglages et la date", async () => {
      const api = server({
        pull: () =>
          Promise.resolve(
            emptyPull({
              cursor: "42",
              produits: [product("p1")],
              unites: [{ id: "u", nom: "pièce", decimale: false, actif: true }],
              categories: [{ id: "k", nom: "Hygiène", actif: true }],
              clients: [{ id: "c1", nom: "Mariam", telephone: null, actif: true }],
              stocks: [{ productId: "p1", quantite: 12 }],
            }),
          ),
      });
      const now = new Date("2026-12-03T10:00:00.000Z");

      await pullChanges(db, api, () => now);

      expect(await db.products.get("p1")).toMatchObject({ nom: "p1", prixVente: 2_500 });
      expect(await db.units.count()).toBe(1);
      expect(await db.categories.count()).toBe(1);
      expect((await db.customers.get("c1"))?.nom).toBe("Mariam");
      expect((await db.stock.get("p1"))?.quantite).toBe(12);
      expect((await db.meta.get(SYNC_CURSOR))?.value).toBe("42");
      expect((await db.meta.get(CATALOG_SYNCED_AT))?.value).toBe(now.toISOString());
      expect(JSON.parse((await db.meta.get(SHOP_SETTINGS))?.value ?? "{}")).toMatchObject(
        {
          plafondRemisePct: 5,
        },
      );
    });

    it("reprend au curseur retenu et suit les pages jusqu'au bout", async () => {
      await db.meta.put({ key: SYNC_CURSOR, value: "100" });
      const seen: string[] = [];
      const api = server({
        pull: (since) => {
          seen.push(since);
          return Promise.resolve(
            since === "100"
              ? emptyPull({ cursor: "150", hasMore: true, produits: [product("p1")] })
              : emptyPull({ cursor: "180", hasMore: false, produits: [product("p2")] }),
          );
        },
      });

      const summary = await pullChanges(db, api);

      expect(seen).toEqual(["100", "150"]);
      expect(summary.pages).toBe(2);
      expect(await db.products.count()).toBe(2);
      expect((await db.meta.get(SYNC_CURSOR))?.value).toBe("180");
    });

    it("un produit désactivé arrive désactivé (rien ne se supprime)", async () => {
      await db.products.put(product("p1") as never);
      const api = server({
        pull: () =>
          Promise.resolve(
            emptyPull({ cursor: "1", produits: [product("p1", { actif: false })] }),
          ),
      });

      await pullChanges(db, api);

      expect((await db.products.get("p1"))?.actif).toBe(false);
    });

    it("une fiche supprimée par l'administrateur disparaît de l'appareil", async () => {
      await db.products.put(product("p1") as never);
      await db.stock.put({ productId: "p1", quantite: 3 });
      await db.packagings.put({
        id: "k1",
        productId: "p1",
        nom: "Carton",
        quantiteBase: 12,
        prixVente: null,
        prixMin: null,
        prixMinGros: null,
        codeBarres: null,
        actif: true,
      });
      await db.categories.put({ id: "c1", nom: "Vieille", actif: true });
      await db.customers.put({ id: "k2", nom: "Parti", telephone: null });
      const api = server({
        pull: () =>
          Promise.resolve(
            emptyPull({
              cursor: "2",
              supprimes: [
                { entity: "product", id: "p1" },
                { entity: "category", id: "c1" },
                { entity: "customer", id: "k2" },
              ],
            }),
          ),
      });

      await pullChanges(db, api);

      expect(await db.products.get("p1")).toBeUndefined();
      expect(await db.stock.get("p1")).toBeUndefined();
      expect(await db.packagings.where("productId").equals("p1").count()).toBe(0);
      expect(await db.categories.get("c1")).toBeUndefined();
      expect(await db.customers.get("k2")).toBeUndefined();
    });

    it("jamais de coût copié pour un vendeur (SYN-04)", async () => {
      const api = server({
        pull: () =>
          Promise.resolve(emptyPull({ cursor: "1", produits: [product("p1")] })),
      });

      await pullChanges(db, api);

      const stored = await db.products.get("p1");
      expect(stored).not.toHaveProperty("prixAchat");
      expect(stored).not.toHaveProperty("coutRevient");
    });

    it("stock local = stock du serveur moins les ventes de l'appareil pas encore envoyées", async () => {
      await db.sales.put({
        id: "s1",
        userId: "u1",
        occurredAt: "2026-12-03T09:00:00.000Z",
        customerId: null,
        customerNom: null,
        lignes: [
          {
            productId: "p1",
            packagingId: null,
            nom: "p1",
            libelle: "pièce",
            quantiteSaisie: 2,
            quantite: 2,
            prixUnitaire: 2_500,
            totalLigne: 5_000,
          },
        ],
        paiements: [],
        sousTotal: 5_000,
        remise: 0,
        total: 5_000,
        montantRegle: 0,
        monnaieRendue: 0,
        resteDu: 5_000,
      });
      await enqueue(db, { ...base, type: "sale.create", entityId: "s1", payload: {} });
      const api = server({
        pull: () =>
          Promise.resolve(
            emptyPull({ cursor: "1", stocks: [{ productId: "p1", quantite: 10 }] }),
          ),
      });

      await pullChanges(db, api);

      expect((await db.stock.get("p1"))?.quantite).toBe(8);
    });

    it("une vente annulée sur l'appareil ne retire plus rien du stock", async () => {
      await db.sales.put({
        id: "s1",
        userId: "u1",
        occurredAt: "2026-12-03T09:00:00.000Z",
        customerId: null,
        customerNom: null,
        lignes: [
          {
            productId: "p1",
            packagingId: null,
            nom: "p1",
            libelle: "pièce",
            quantiteSaisie: 2,
            quantite: 2,
            prixUnitaire: 2_500,
            totalLigne: 5_000,
          },
        ],
        paiements: [],
        sousTotal: 5_000,
        remise: 0,
        total: 5_000,
        montantRegle: 0,
        monnaieRendue: 0,
        resteDu: 5_000,
        annulee: { motif: "Erreur", le: "2026-12-03T09:30:00.000Z" },
      });
      await enqueue(db, { ...base, type: "sale.create", entityId: "s1", payload: {} });
      const api = server({
        pull: () =>
          Promise.resolve(
            emptyPull({ cursor: "1", stocks: [{ productId: "p1", quantite: 10 }] }),
          ),
      });

      await pullChanges(db, api);

      expect((await db.stock.get("p1"))?.quantite).toBe(10);
    });

    it("une page qui échoue en route laisse la copie et le curseur intacts", async () => {
      await db.meta.put({ key: SYNC_CURSOR, value: "7" });
      const api = server({
        pull: () =>
          Promise.reject(
            new ApiError({ status: 0, code: "NETWORK", message: "Pas de connexion." }),
          ),
      });

      await expect(pullChanges(db, api)).rejects.toBeInstanceOf(ApiError);

      expect((await db.meta.get(SYNC_CURSOR))?.value).toBe("7");
    });
  });

  describe("un tour complet", () => {
    it("envoie d'abord, reçoit ensuite", async () => {
      await enqueue(db, { ...base, type: "sale.create", entityId: "s1", payload: {} });
      const order: string[] = [];
      const api: SyncApi = {
        push: (ops) => {
          order.push("push");
          return Promise.resolve({
            resultats: (ops as { opId: string }[]).map((o) => ({
              opId: o.opId,
              statut: "APPLIQUEE" as const,
              erreur: null,
              code: null,
            })),
          });
        },
        pull: () => {
          order.push("pull");
          return Promise.resolve(emptyPull());
        },
      };

      const result = await syncOnce(db, api);

      expect(order).toEqual(["push", "pull"]);
      expect(result.push.done).toBe(1);
    });

    it("une opération restée « en cours d'envoi » repart", async () => {
      const opId = await enqueue(db, {
        ...base,
        type: "sale.create",
        entityId: "s1",
        payload: {},
      });
      await db.outbox.where("opId").equals(opId).modify({ status: "sending" });
      const api = server();

      await syncOnce(db, api);

      expect(api.pushed[0]).toHaveLength(1);
      expect(await db.outbox.count()).toBe(0);
    });

    it("une panne réseau à l'envoi s'arrête là : rien n'est reçu, rien n'est perdu", async () => {
      await enqueue(db, { ...base, type: "sale.create", entityId: "s1", payload: {} });
      const pull = vi.fn();
      const api: SyncApi = {
        push: () =>
          Promise.reject(
            new ApiError({ status: 0, code: "NETWORK", message: "Pas de connexion." }),
          ),
        pull,
      };

      await expect(syncOnce(db, api)).rejects.toBeInstanceOf(ApiError);

      expect(pull).not.toHaveBeenCalled();
      expect(await db.outbox.count()).toBe(1);
    });
  });
});

describe("une vente mise en file avant la mise à jour", () => {
  it("part avec le prix payé, repris de la vente gardée sur l'appareil", async () => {
    const db = new BoutiqueDb(`test-prix-${crypto.randomUUID()}`);
    await db.sales.add({
      id: "v1",
      userId: "u1",
      occurredAt: "2026-12-10T09:00:00.000Z",
      customerId: null,
      customerNom: null,
      lignes: [
        {
          productId: "p1",
          packagingId: null,
          nom: "Savon",
          libelle: "pièce",
          quantiteSaisie: 1,
          quantite: 1,
          prixUnitaire: 5_000,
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
    });
    await db.outbox.add({
      opId: "op1",
      type: "sale.create",
      entityId: "v1",
      userId: "u1",
      deviceId: "d1",
      occurredAt: "2026-12-10T09:00:00.000Z",
      payload: { id: "v1", lignes: [{ productId: "p1", quantiteSaisie: 1 }] },
      status: "pending",
      attempts: 0,
      lastError: null,
    });
    const sent: unknown[] = [];

    await pushPending(db, {
      push: (operations) => {
        sent.push(...operations);
        return Promise.resolve({
          resultats: [{ opId: "op1", statut: "APPLIQUEE", erreur: null, code: null }],
        });
      },
      pull: () => Promise.reject(new Error("inutile")),
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      payload: {
        lignes: [{ productId: "p1", quantiteSaisie: 1, prixUnitaire: 5_000 }],
      },
    });
    db.close();
  });
});
