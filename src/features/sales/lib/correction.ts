import type { BoutiqueDb } from "@/lib/offline/db";
import { newCartLine, type CartLine } from "./cart";

interface SoldLine {
  productId: string;
  quantiteSaisie: number;
  quantite: number;
  prixUnitaire: number;
  /** Le tarif de la vente corrigée : la correction le garde. Absent : détail. */
  tarif?: "DETAIL" | "GROS" | null;
}

/**
 * Le panier qui refait une vente à corriger : mêmes articles, mêmes quantités, mêmes prix,
 * prêts à être changés. Un article qui n'existe plus sur l'appareil est compté dans `missing`.
 */
export async function cartFromSale(
  db: BoutiqueDb,
  sold: readonly SoldLine[],
): Promise<{ lines: CartLine[]; missing: number }> {
  const lines: CartLine[] = [];
  let missing = 0;
  for (const item of sold) {
    const product = await db.products.get(item.productId);
    if (product === undefined) {
      missing += 1;
      continue;
    }
    const unit = (await db.units.get(product.unitId)) ?? null;
    const perUnit = item.quantiteSaisie > 0 ? item.quantite / item.quantiteSaisie : 1;
    const packagings = await db.packagings
      .where("productId")
      .equals(product.id)
      .toArray();
    const packaging =
      perUnit === 1 ? null : (packagings.find((p) => p.quantiteBase === perUnit) ?? null);
    if (perUnit !== 1 && packaging === null) {
      missing += 1;
      continue;
    }
    const tarif = item.tarif ?? "DETAIL";
    const line = newCartLine(product, unit, packaging, tarif);
    lines.push({
      ...line,
      tarifChoisi: tarif === "GROS",
      quantiteSaisie: item.quantiteSaisie,
      prixUnitaire: item.prixUnitaire,
    });
  }
  return { lines, missing };
}
