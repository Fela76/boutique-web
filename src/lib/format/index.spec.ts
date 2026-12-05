import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatGNF,
  formatWeekdayDate,
  formatPhone,
  formatQuantity,
} from "./index";

/** Intl utilise des espaces insécables : on les normalise pour comparer. */
const plain = (text: string): string => text.replace(/[  ]/g, " ");

describe("format", () => {
  it("formate un montant en GNF", () => {
    expect(plain(formatGNF(125000))).toBe("125 000 GNF");
    expect(plain(formatGNF(0))).toBe("0 GNF");
  });

  it("écrit le jour de la semaine avec la date : « Lundi 23/11/2026 »", () => {
    expect(formatWeekdayDate("2026-11-23T10:00:00.000Z")).toBe("Lundi 23/11/2026");
  });

  it("formate une quantité décimale à la française", () => {
    expect(formatQuantity(1.5)).toBe("1,5");
    expect(formatQuantity(2)).toBe("2");
  });

  it("formate une date en jj/mm/aaaa (heure de Conakry)", () => {
    expect(formatDate("2026-11-23T23:30:00Z")).toBe("23/11/2026");
    expect(formatDate("pas une date")).toBe("");
  });

  it("formate une date avec l'heure (heure de Conakry)", () => {
    expect(formatDateTime("2026-11-23T23:30:00Z")).toBe("23/11/2026 à 23:30");
    expect(formatDateTime("2026-12-01T00:05:00Z")).toBe("01/12/2026 à 00:05");
    expect(formatDateTime("pas une date")).toBe("");
  });

  it("formate un mobile guinéen", () => {
    expect(formatPhone("622000000")).toBe("+224 622 00 00 00");
    expect(formatPhone("+224 622 00 00 00")).toBe("+224 622 00 00 00");
    expect(formatPhone("0033 1 23")).toBe("0033 1 23");
  });
});
