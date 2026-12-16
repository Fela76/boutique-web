import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { getDb } from "./db";
import { answerFromPendingCatalog, withPendingCatalog } from "./pending-catalog";
import { assertBarcodeFree, saveOrQueue, updateOperation } from "./save-or-queue";
import { queueOperation } from "./send-or-queue";

const author = { id: "u1", deviceId: null };
const page = (data: unknown[]) => ({ success: true, data });
const list = async (path: string, data: unknown[], query = "") =>
  (
    (await withPendingCatalog(path, new URLSearchParams(query), page(data))) as {
      data: Record<string, unknown>[];
    }
  ).data;

const createRice = () =>
  queueOperation(
    {
      type: "product.create",
      entityId: "p-riz",
      payload: { nom: "Riz", unitId: "u-kg", prixVente: 9000, codeBarres: "600123" },
    },
    author,
  );

beforeEach(async () => {
  const db = getDb();
  await Promise.all(db.tables.map((table) => table.clear()));
  await db.units.put({ id: "u-kg", nom: "kg", decimale: true, actif: true });
});

describe("produits créés ou modifiés sans Internet", () => {
  it("un produit créé est tout de suite sur l'appareil, avec un stock à zéro", async () => {
    await createRice();

    expect((await getDb().products.get("p-riz"))?.prixVente).toBe(9000);
    expect((await getDb().stock.get("p-riz"))?.quantite).toBe(0);
    expect(await getDb().outbox.count()).toBe(1);
  });

  it("il apparaît en tête de la liste et sa fiche s'ouvre", async () => {
    await createRice();

    const rows = await list("/products", [{ id: "p-savon", nom: "Savon" }]);
    expect(rows.map((row) => row["nom"])).toEqual(["Riz", "Savon"]);
    expect(rows[0]?.["enAttente"]).toBe(true);
    expect(await answerFromPendingCatalog("/products/p-riz?")).not.toBeNull();
    expect(await answerFromPendingCatalog("/products/p-autre?")).toBeNull();
  });

  it("il ne s'affiche pas dans une recherche qui ne le concerne pas", async () => {
    await createRice();

    expect(await list("/products", [], "search=savon")).toEqual([]);
  });

  it("un nouveau prix se voit sur la copie, la liste et la fiche", async () => {
    await createRice();
    await queueOperation(
      {
        type: "product.update",
        entityId: "p-riz",
        payload: { prixVente: 12_000, avant: { prixVente: 9000 } },
      },
      author,
    );

    expect((await getDb().products.get("p-riz"))?.prixVente).toBe(12_000);
    const rows = await list("/products", []);
    expect(rows[0]?.["prixVente"]).toBe(12_000);
    expect(rows[0]).not.toHaveProperty("avant");
  });

  it("les conditionnements gardent l'identifiant donné sur l'appareil", async () => {
    await createRice();
    await queueOperation(
      {
        type: "product.packagings",
        entityId: "p-riz",
        payload: {
          conditionnements: [{ nouvelId: "k1", nom: "Sac", quantiteBase: 50 }],
        },
      },
      author,
    );

    expect((await getDb().packagings.get("k1"))?.productId).toBe("p-riz");
    const answer = await answerFromPendingCatalog("/products/p-riz/packagings?");
    expect(answer?.payload).toMatchObject({ data: [{ id: "k1", nom: "Sac" }] });
  });

  it("un code-barres déjà sur l'appareil est refusé avant la mise en file", async () => {
    await createRice();

    await expect(assertBarcodeFree("600123")).rejects.toThrow(/Riz/);
    await expect(assertBarcodeFree("600123", "p-riz")).resolves.toBeUndefined();
  });
});

describe("fiches et listes en attente", () => {
  it("un fournisseur créé apparaît, puis sa modification", async () => {
    await queueOperation(
      { type: "supplier.create", entityId: "s1", payload: { nom: "Bah" } },
      author,
    );
    await queueOperation(
      {
        type: "supplier.update",
        entityId: "s1",
        payload: { quartier: "Madina", avant: { quartier: null } },
      },
      author,
    );

    expect(await list("/suppliers", [])).toMatchObject([
      { id: "s1", nom: "Bah", quartier: "Madina", enAttente: true },
    ]);
  });

  it("un client modifié montre ses nouvelles coordonnées", async () => {
    await queueOperation(
      {
        type: "customer.update",
        entityId: "c1",
        payload: { quartier: "Ratoma", avant: { quartier: null } },
      },
      author,
    );

    const rows = await list("/customers", [{ id: "c1", nom: "Mariama" }]);
    expect(rows[0]).toMatchObject({ nom: "Mariama", quartier: "Ratoma" });
  });

  it("une catégorie et une unité créées sont dans les listes de choix", async () => {
    await queueOperation(
      { type: "category.create", entityId: "c9", payload: { nom: "Épices" } },
      author,
    );
    await queueOperation(
      { type: "unit.create", entityId: "u9", payload: { nom: "bassine" } },
      author,
    );

    expect(await list("/categories", [])).toMatchObject([{ id: "c9", nom: "Épices" }]);
    expect(await list("/units", [])).toMatchObject([{ id: "u9", nom: "bassine" }]);
  });
});

describe("saveOrQueue", () => {
  const options = (direct: () => Promise<string>) => ({
    author,
    direct,
    operation: () => ({
      type: "supplier.create" as const,
      entityId: "s1",
      payload: { nom: "Bah" },
    }),
    local: () => "en attente",
  });

  it("passe par le serveur quand il répond", async () => {
    expect(await saveOrQueue(options(() => Promise.resolve("serveur")))).toBe("serveur");
    expect(await getDb().outbox.count()).toBe(0);
  });

  it("met en file sans réseau", async () => {
    const offline = () =>
      Promise.reject(new ApiError({ status: 0, code: "NETWORK", message: "" }));
    expect(await saveOrQueue(options(offline))).toBe("en attente");
    expect(await getDb().outbox.count()).toBe(1);
  });

  it("laisse passer un vrai refus du serveur", async () => {
    const refused = () => Promise.reject(new ApiError({ status: 409, message: "non" }));
    await expect(saveOrQueue(options(refused))).rejects.toThrow("non");
    expect(await getDb().outbox.count()).toBe(0);
  });

  it("met en file sans essayer quand des opérations attendent déjà", async () => {
    await createRice();
    let called = false;
    await saveOrQueue(
      options(() => {
        called = true;
        return Promise.resolve("serveur");
      }),
    );
    expect(called).toBe(false);
    expect(await getDb().outbox.count()).toBe(2);
  });
});

describe("updateOperation", () => {
  it("ne garde que ce qui a changé, avec la valeur d'avant", () => {
    expect(
      updateOperation(
        "product.update",
        "p1",
        { nom: "Riz", prixVente: 12_000, codeBarres: null },
        { nom: "Riz", prixVente: 9000, codeBarres: null },
      )?.payload,
    ).toEqual({ prixVente: 12_000, avant: { prixVente: 9000 } });
  });

  it("rien n'a changé : rien à envoyer", () => {
    expect(
      updateOperation("customer.update", "c1", { nom: "A" }, { nom: "A" }),
    ).toBeNull();
  });
});
