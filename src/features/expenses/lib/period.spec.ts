import { describe, expect, it } from "vitest";
import { periodDays, today } from "./period";

const now = new Date("2026-12-15T14:30:00.000Z");

describe("periodDays", () => {
  it("aujourd'hui", () => {
    expect(periodDays("jour", now)).toEqual({ from: "2026-12-15", to: "2026-12-15" });
  });
  it("7 jours : aujourd'hui et les 6 jours d'avant", () => {
    expect(periodDays("7j", now)).toEqual({ from: "2026-12-09", to: "2026-12-15" });
  });
  it("ce mois : du 1er au dernier jour", () => {
    expect(periodDays("mois", now)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(periodDays("mois", new Date("2026-02-10T00:00:00.000Z")).to).toBe(
      "2026-02-28",
    );
  });
  it("cette année", () => {
    expect(periodDays("annee", now)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });
  it("la date du jour pour préremplir le formulaire", () => {
    expect(today(now)).toBe("2026-12-15");
  });
});
