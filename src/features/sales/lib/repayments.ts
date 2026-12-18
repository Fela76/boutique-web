/** Ce qui a déjà été remboursé sur une vente à crédit, et ce qu'il reste à payer. */
export interface RepaymentView {
  /** Montant déjà remboursé sur cette vente. */
  rembourse: number;
  /** Reste à payer aujourd'hui. */
  reste: number;
  /** Vente à crédit dont la dette est entièrement remboursée. */
  soldee: boolean;
}

interface CreditSale {
  resteDu: number;
  rembourse?: number | undefined;
  resteActuel?: number | undefined;
}

export function repaymentView(sale: CreditSale): RepaymentView {
  const rembourse = sale.rembourse ?? 0;
  const reste = sale.resteActuel ?? Math.max(sale.resteDu - rembourse, 0);
  return { rembourse, reste, soldee: sale.resteDu > 0 && reste === 0 };
}
