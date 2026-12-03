import { describe, expect, it } from "vitest";
import { periodDays } from "./period";

const now = new Date("2026-12-15T14:30:00.000Z");

describe("periodDays (rapports)", () => {
  it("aujourd'hui, 7 jours, ce mois, cette année", () => {
    expect(periodDays("jour", now)).toEqual({ from: "2026-12-15", to: "2026-12-15" });
    expect(periodDays("7j", now)).toEqual({ from: "2026-12-09", to: "2026-12-15" });
    expect(periodDays("mois", now)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(periodDays("annee", now)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });
});
