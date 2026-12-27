import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { getDb } from "./db";
import { saveOrQueue } from "./save-or-queue";

const author = { id: "u1", deviceId: "d1" };

beforeEach(async () => {
  const db = getDb();
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe("saveOrQueue : la fiche entre sur l'appareil dès que le serveur l'accepte", () => {
  it("un produit créé en ligne est tout de suite dans la copie de l'appareil", async () => {
    await saveOrQueue({
      author,
      direct: () => Promise.resolve("ok"),
      operation: () => ({
        type: "product.create",
        entityId: "p-new",
        payload: { nom: "Écouteurs Bluetooth", unitId: "u-piece", prixMin: 20_000 },
      }),
      local: () => "local",
    });

    const product = await getDb().products.get("p-new");
    expect(product).toMatchObject({ nom: "Écouteurs Bluetooth", prixMin: 20_000 });
    expect(await getDb().outbox.count()).toBe(0);
  });

  it("sans réseau, la fiche est mise en file ET copiée, comme avant", async () => {
    await saveOrQueue({
      author,
      direct: () =>
        Promise.reject(
          new ApiError({ status: 0, code: "NETWORK", message: "Hors ligne" }),
        ),
      operation: () => ({
        type: "product.create",
        entityId: "p-off",
        payload: { nom: "Câble", unitId: "u-piece" },
      }),
      local: () => "local",
    });

    expect(await getDb().products.get("p-off")).toBeDefined();
    expect(await getDb().outbox.count()).toBe(1);
  });

  it("un refus du serveur (4xx) ne copie rien", async () => {
    await expect(
      saveOrQueue({
        author,
        direct: () =>
          Promise.reject(
            new ApiError({ status: 409, code: "X", message: "Existe déjà" }),
          ),
        operation: () => ({
          type: "product.create",
          entityId: "p-refuse",
          payload: { nom: "Doublon", unitId: "u-piece" },
        }),
        local: () => "local",
      }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(await getDb().products.get("p-refuse")).toBeUndefined();
  });
});
