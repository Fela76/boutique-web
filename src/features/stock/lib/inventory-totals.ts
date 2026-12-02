import type { InventoryDetail, InventoryLine } from "../api/inventory-schemas";

/**
 * Remplace (ou ajoute en tête) une ligne et recalcule les totaux affichés :
 * produits comptés, nombre d'écarts, valeur. Évite de recharger toute la session
 * à chaque comptage saisi.
 */
export function withLine(detail: InventoryDetail, line: InventoryLine): InventoryDetail {
  const exists = detail.lignes.some((l) => l.productId === line.productId);
  const lignes = exists
    ? detail.lignes.map((l) => (l.productId === line.productId ? line : l))
    : [line, ...detail.lignes];
  return withTotals(detail, lignes);
}

export function withoutLine(detail: InventoryDetail, productId: string): InventoryDetail {
  return withTotals(
    detail,
    detail.lignes.filter((l) => l.productId !== productId),
  );
}

function withTotals(detail: InventoryDetail, lignes: InventoryLine[]): InventoryDetail {
  return {
    ...detail,
    lignes,
    produits: lignes.length,
    nbEcarts: lignes.filter((l) => l.ecart !== 0).length,
    totalEcart: lignes.reduce((sum, l) => sum + l.valeurEcart, 0),
  };
}
