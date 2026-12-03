import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BoutiqueDb } from "@/lib/offline/db";
import { createLocalCustomer } from "./local-customer";

describe("createLocalCustomer", () => {
  let db: BoutiqueDb;
  beforeEach(() => {
    db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
  });
  afterEach(async () => {
    await db.delete();
  });

  it("écrit le client et sa création à envoyer, ensemble", async () => {
    const customer = await createLocalCustomer(db, {
      nom: "  Mariam Camara ",
      userId: "u1",
      deviceId: "d1",
    });

    expect(customer.nom).toBe("Mariam Camara");
    expect(await db.customers.get(customer.id)).toMatchObject({ nom: "Mariam Camara" });
    const ops = await db.outbox.toArray();
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({
      type: "customer.create",
      entityId: customer.id,
      payload: { id: customer.id, nom: "Mariam Camara" },
      status: "pending",
    });
  });
});
