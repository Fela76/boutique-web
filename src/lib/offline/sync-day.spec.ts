import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { CartLine } from "@/features/sales/lib/cart";
import { recordSale } from "@/features/sales/lib/record-sale";
import { BoutiqueDb } from "./db";
import { pullChanges, syncOnce, type SyncApi } from "./sync-engine";
import type { Pull, PushResponse } from "./sync-schemas";

/**
 * O-04 — test de coupure côté appareil : deux appareils font une journée de ventes hors ligne, puis
 * se synchronisent avec un serveur qui « coupe » : requête perdue avant d'arriver, ou réponse perdue
 * APRÈS que le serveur a tout appliqué. Exigence : 0 perte, 0 doublon, stock identique partout.
 */

function rng(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

const network = () =>
  new ApiError({ status: 0, code: "NETWORK", message: "Pas de connexion." });

interface WireOp {
  opId: string;
  type: string;
  entityId: string;
  payload: { lignes?: { productId: string; quantiteSaisie: number }[] };
}

const PRODUCTS = ["p1", "p2", "p3"];
const INITIAL = 500;
const PRICE = 2_500;

/** Un serveur minimal qui a la garantie de l'API : un `op_id` (et une vente) n'est appliqué qu'une fois. */
class FlakyServer {
  readonly seen = new Set<string>();
  readonly sales = new Set<string>();
  readonly stock = new Map<string, number>(PRODUCTS.map((id) => [id, INITIAL]));
  applications = 0;
  requests = 0;
  failures = 0;
  private cursor = 0;

  constructor(
    private readonly random: () => number,
    private readonly dropRequest: number,
    private readonly dropResponse: number,
    private readonly rejects: (op: WireOp) => boolean = () => false,
  ) {}

  asApi(): SyncApi {
    return { push: this.push, pull: this.pull };
  }

  private push = (operations: unknown[]): Promise<PushResponse> => {
    this.requests += 1;
    if (this.random() < this.dropRequest) {
      this.failures += 1;
      return Promise.reject(network());
    }
    const resultats = (operations as WireOp[]).map((op) => {
      if (this.rejects(op)) {
        return {
          opId: op.opId,
          statut: "REJETEE" as const,
          erreur: "Produit désactivé.",
          code: null,
        };
      }
      if (!this.seen.has(op.opId)) {
        this.seen.add(op.opId);
        if (op.type === "sale.create" && !this.sales.has(op.entityId)) {
          this.sales.add(op.entityId);
          this.applications += 1;
          for (const line of op.payload.lignes ?? []) {
            this.stock.set(
              line.productId,
              (this.stock.get(line.productId) ?? 0) - line.quantiteSaisie,
            );
          }
        }
      }
      return { opId: op.opId, statut: "APPLIQUEE" as const, erreur: null, code: null };
    });
    // La réponse se perd en route : le serveur a tout fait, l'appareil ne le sait pas.
    if (this.random() < this.dropResponse) {
      this.failures += 1;
      return Promise.reject(network());
    }
    return Promise.resolve({ resultats });
  };

  private pull = (): Promise<Pull> => {
    if (this.random() < this.dropRequest) {
      this.failures += 1;
      return Promise.reject(network());
    }
    this.cursor += 1;
    return Promise.resolve({
      cursor: String(this.cursor),
      hasMore: false,
      boutique: { nom: "B", adresse: null, telephone: null, plafondRemisePct: 0 },
      produits: [],
      conditionnements: [],
      categories: [],
      unites: [],
      clients: [],
      stocks: [...this.stock].map(([productId, quantite]) => ({ productId, quantite })),
      supprimes: [],
    });
  };
}

async function newDevice(): Promise<BoutiqueDb> {
  const db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
  await db.stock.bulkPut(PRODUCTS.map((productId) => ({ productId, quantite: INITIAL })));
  return db;
}

const line = (productId: string, quantite: number): CartLine => ({
  key: productId,
  productId,
  packagingId: null,
  nom: productId,
  libelle: "pièce",
  quantiteBase: 1,
  decimal: false,
  quantiteSaisie: quantite,
  prixUnitaire: PRICE,
  prixMin: null,
  tarif: "DETAIL",
  minimums: { DETAIL: null, GROS: null },
  tarifChoisi: false,
  cout: null,
});

/** La journée d'un appareil : des ventes hors ligne, de 1 à 3 articles, payées en espèces. */
async function sellAll(
  db: BoutiqueDb,
  userId: string,
  count: number,
  random: () => number,
) {
  const soldBy = new Map<string, number>();
  for (let i = 0; i < count; i += 1) {
    const lines = PRODUCTS.filter(() => random() < 0.5).map((id) =>
      line(id, 1 + Math.floor(random() * 3)),
    );
    if (lines.length === 0) lines.push(line("p1", 1));
    const total = lines.reduce(
      (sum, l) => sum + l.quantiteSaisie * (l.prixUnitaire ?? 0),
      0,
    );
    await recordSale(db, {
      userId,
      deviceId: userId,
      customer: null,
      lignes: lines,
      remise: 0,
      paiements: [{ moyen: "ESPECES", montant: total }],
    });
    for (const l of lines)
      soldBy.set(l.productId, (soldBy.get(l.productId) ?? 0) + l.quantiteSaisie);
  }
  return soldBy;
}

/** Le moteur rejoue jusqu'à ce que la file soit vide, comme le fait l'application avec ses nouvelles tentatives. */
async function syncUntilEmpty(
  db: BoutiqueDb,
  server: SyncApi,
  maxTurns = 400,
): Promise<number> {
  for (let turn = 1; turn <= maxTurns; turn += 1) {
    try {
      await syncOnce(db, server);
    } catch {
      // Coupure : l'application attend, puis réessaie (voir SyncRuntime).
    }
    if ((await db.outbox.count()) === 0) return turn;
  }
  throw new Error("La file ne s'est pas vidée.");
}

describe("O-04 — journée de ventes hors ligne sur deux appareils", () => {
  let a: BoutiqueDb;
  let b: BoutiqueDb;
  beforeEach(async () => {
    a = await newDevice();
    b = await newDevice();
  });
  afterEach(async () => {
    await a.delete();
    await b.delete();
  });

  it("0 perte, 0 doublon, même avec 30 % de requêtes perdues et 30 % de réponses perdues", async () => {
    const random = rng(20_261_203);
    const server = new FlakyServer(random, 0.3, 0.3);
    const soldA = await sellAll(a, "u-a", 230, random);
    const soldB = await sellAll(b, "u-b", 230, random);
    expect(await a.outbox.count()).toBe(230);
    expect(await b.outbox.count()).toBe(230);

    // Les deux appareils se synchronisent à tour de rôle, dans le désordre.
    await Promise.all([
      syncUntilEmpty(a, server.asApi()),
      syncUntilEmpty(b, server.asApi()),
    ]);

    expect(server.failures).toBeGreaterThan(5);
    expect(server.sales.size).toBe(460);
    expect(server.applications).toBe(460);
    expect(await a.outbox.count()).toBe(0);
    expect(await b.outbox.count()).toBe(0);
    for (const productId of PRODUCTS) {
      const sold = (soldA.get(productId) ?? 0) + (soldB.get(productId) ?? 0);
      expect(server.stock.get(productId)).toBe(INITIAL - sold);
    }
  }, 120_000);

  it("après la synchronisation, les deux appareils ont exactement le stock du serveur", async () => {
    const random = rng(42);
    const server = new FlakyServer(random, 0.2, 0.2);
    await sellAll(a, "u-a", 40, random);
    await sellAll(b, "u-b", 40, random);

    await Promise.all([
      syncUntilEmpty(a, server.asApi()),
      syncUntilEmpty(b, server.asApi()),
    ]);
    // Un dernier pull propre : plus rien n'attend, chaque appareil voit aussi les ventes de l'autre.
    const calm = new FlakyServer(random, 0, 0);
    for (const [productId, quantite] of server.stock) calm.stock.set(productId, quantite);
    await pullChanges(a, calm.asApi());
    await pullChanges(b, calm.asApi());

    for (const productId of PRODUCTS) {
      expect((await a.stock.get(productId))?.quantite).toBe(server.stock.get(productId));
      expect((await b.stock.get(productId))?.quantite).toBe(server.stock.get(productId));
    }
  }, 120_000);

  it("pendant la coupure, le stock local d'un appareil ne compte pas deux fois ses ventes au pull", async () => {
    const random = rng(7);
    const server = new FlakyServer(random, 0, 0);
    const sold = await sellAll(a, "u-a", 10, random);
    const offlineStock = new Map<string, number>();
    for (const productId of PRODUCTS) {
      offlineStock.set(productId, (await a.stock.get(productId))?.quantite ?? 0);
    }

    // Le serveur n'a encore rien reçu de cet appareil : un pull ne doit pas remonter le stock.
    await pullChanges(a, server.asApi());

    for (const productId of PRODUCTS) {
      expect((await a.stock.get(productId))?.quantite).toBe(offlineStock.get(productId));
      expect((await a.stock.get(productId))?.quantite).toBe(
        INITIAL - (sold.get(productId) ?? 0),
      );
    }
  });

  it("une vente refusée par le serveur reste dans la file avec son motif ; les autres partent", async () => {
    const random = rng(99);
    let first: string | undefined;
    const server = new FlakyServer(random, 0, 0, (op) => {
      first ??= op.entityId;
      return op.entityId === first;
    });
    await sellAll(a, "u-a", 5, random);

    await syncOnce(a, server.asApi());

    const left = await a.outbox.toArray();
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({
      status: "rejected",
      lastError: "Produit désactivé.",
    });
    expect(server.sales.size).toBe(4);
    // Renvoyer ne change rien : la vente refusée n'est pas renvoyée seule, les autres ne sont pas refaites.
    await syncOnce(a, server.asApi());
    expect(server.applications).toBe(4);
    expect(await a.outbox.count()).toBe(1);
  });
});
