import { describe, expect, it } from "vitest";
import { dayRange, readSearch } from "./day-range";

describe("dayRange", () => {
  it("de minuit à 23 h 59 du jour donné", () => {
    expect(dayRange(new Date("2026-12-02T14:30:00.000Z"))).toEqual({
      from: "2026-12-02T00:00:00.000Z",
      to: "2026-12-02T23:59:59.999Z",
    });
  });
});

describe("readSearch", () => {
  it("un identifiant de vente (QR provisoire) ouvre la vente", () => {
    expect(readSearch("ABCDEF12-0000-4000-8000-000000000000")).toEqual({
      kind: "saleId",
      id: "abcdef12-0000-4000-8000-000000000000",
    });
  });

  it("un numéro de reçu ou un nom reste une recherche", () => {
    expect(readSearch(" A1-000042 ")).toEqual({ kind: "text", text: "A1-000042" });
    expect(readSearch("savon")).toEqual({ kind: "text", text: "savon" });
  });
});
