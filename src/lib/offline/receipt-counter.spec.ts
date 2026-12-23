import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { BoutiqueDb } from "./db";
import {
  formatReceiptNumber,
  noteServerReceiptCounter,
  reserveReceiptNumber,
} from "./receipt-counter";

let db: BoutiqueDb;
beforeEach(() => {
  db = new BoutiqueDb(`counter-${Math.random()}`);
});

describe("compteur de reçus", () => {
  it("formate le code et le compteur sur six chiffres", () => {
    expect(formatReceiptNumber("A1", 42)).toBe("A1-000042");
  });

  it("donne A1-000001, A1-000002… sans trou, sans réseau", async () => {
    expect(await reserveReceiptNumber(db, "A1")).toBe("A1-000001");
    expect(await reserveReceiptNumber(db, "A1")).toBe("A1-000002");
    expect(await reserveReceiptNumber(db, "A1")).toBe("A1-000003");
  });

  it("chaque appareil a son compteur : A1 et A2 ne se mélangent pas", async () => {
    await reserveReceiptNumber(db, "A1");
    await reserveReceiptNumber(db, "A1");
    expect(await reserveReceiptNumber(db, "A2")).toBe("A2-000001");
  });

  it("rattrape le serveur : un compteur local en retard repart du dernier numéro connu", async () => {
    await reserveReceiptNumber(db, "A1");
    await noteServerReceiptCounter(db, "A1", 41);
    expect(await reserveReceiptNumber(db, "A1")).toBe("A1-000042");
  });

  it("ne recule jamais : un vieux repère du serveur ne fait pas reprendre un numéro déjà donné", async () => {
    for (let i = 0; i < 5; i += 1) await reserveReceiptNumber(db, "A1");
    await noteServerReceiptCounter(db, "A1", 2);
    expect(await reserveReceiptNumber(db, "A1")).toBe("A1-000006");
  });

  it("deux réservations en même temps donnent deux numéros différents", async () => {
    const numbers = await Promise.all(
      [1, 2, 3, 4].map(() =>
        db.transaction("rw", db.meta, () => reserveReceiptNumber(db, "A1")),
      ),
    );
    expect(new Set(numbers).size).toBe(4);
  });
});
