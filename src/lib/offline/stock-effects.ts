import * as z from "zod";

/** Ce que les opérations en attente feront au stock, par produit, en unité de base. */
const line = z.object({ productId: z.string(), quantite: z.number() });

const effectSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("stock.exit"), payload: line }),
  // Produit créé avec son stock de départ : la quantité est déjà dans l'unité du produit.
  z.object({
    type: z.literal("product.quick-create"),
    entityId: z.string(),
    payload: z.object({ quantite: z.number() }),
  }),
  // Arrivage : l'appareil a converti en unité de base (carton → pièces) au moment du geste.
  z.object({
    type: z.literal("stock.quick-add"),
    local: z.object({ productId: z.string(), quantiteBase: z.number() }),
  }),
  z.object({
    type: z.literal("purchase.receive"),
    local: z.object({ lignes: z.array(line) }),
  }),
  z.object({
    // Annulation d'un mouvement, inventaire validé, produit recompté : l'appareil a calculé
    // l'écart au moment du geste.
    type: z.enum([
      "stock.reverse",
      "inventory.validate",
      "inventory.record",
      "anomaly.resolve",
    ]),
    local: z.object({ stock: z.array(line) }),
  }),
  z.object({
    type: z.literal("purchase.create"),
    local: z.object({
      detail: z.object({ statutReception: z.string(), lignes: z.array(line) }),
    }),
  }),
]);
type Effect = z.infer<typeof effectSchema>;

function linesOf(op: Effect): { productId: string; delta: number }[] {
  switch (op.type) {
    case "stock.reverse":
    case "inventory.validate":
    case "inventory.record":
    case "anomaly.resolve":
      return op.local.stock.map((l) => ({ productId: l.productId, delta: l.quantite }));
    case "product.quick-create":
      return [{ productId: op.entityId, delta: op.payload.quantite }];
    case "stock.quick-add":
      return [{ productId: op.local.productId, delta: op.local.quantiteBase }];
    case "stock.exit":
      return [{ productId: op.payload.productId, delta: -op.payload.quantite }];
    case "purchase.receive":
      return op.local.lignes.map((l) => ({ productId: l.productId, delta: l.quantite }));
    case "purchase.create":
      // Seulement si la marchandise était déjà là.
      return op.local.detail.statutReception === "RECU"
        ? op.local.detail.lignes.map((l) => ({
            productId: l.productId,
            delta: l.quantite,
          }))
        : [];
  }
}

export function stockDeltas(ops: readonly unknown[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const op of ops) {
    const parsed = effectSchema.safeParse(op);
    if (!parsed.success) continue;
    for (const { productId, delta } of linesOf(parsed.data)) {
      totals.set(productId, (totals.get(productId) ?? 0) + delta);
    }
  }
  return totals;
}
