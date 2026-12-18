import { describe, expect, it } from "vitest";
import { repaymentView } from "./repayments";

describe("repaymentView", () => {
  it("sans information du serveur, tout le reste dû reste à payer", () => {
    expect(repaymentView({ resteDu: 8000 })).toEqual({
      rembourse: 0,
      reste: 8000,
      soldee: false,
    });
  });

  it("un remboursement partiel baisse ce qui reste à payer", () => {
    expect(repaymentView({ resteDu: 8000, rembourse: 3000, resteActuel: 5000 })).toEqual({
      rembourse: 3000,
      reste: 5000,
      soldee: false,
    });
  });

  it("tout remboursé : la vente est soldée", () => {
    expect(repaymentView({ resteDu: 8000, rembourse: 8000, resteActuel: 0 }).soldee).toBe(
      true,
    );
  });

  it("une vente payée comptant n'est pas « soldée »", () => {
    expect(repaymentView({ resteDu: 0 }).soldee).toBe(false);
  });
});
