import { describe, expect, it } from "vitest";
import { isStale } from "./stale";

const now = new Date("2026-12-03T12:00:00.000Z");

describe("isStale (SYN-08)", () => {
  it("plus de 24 heures : alerte", () => {
    expect(isStale("2026-12-02T11:59:00.000Z", now)).toBe(true);
  });

  it("moins de 24 heures : pas d'alerte", () => {
    expect(isStale("2026-12-02T12:30:00.000Z", now)).toBe(false);
  });

  it("une date illisible n'alerte pas", () => {
    expect(isStale("hier", now)).toBe(false);
  });
});
