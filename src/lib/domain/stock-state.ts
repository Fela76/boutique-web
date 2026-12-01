/**
 * État du stock d'un produit (STK-01), sans base ni effet de bord.
 *
 * Copie exacte de `stockState()` de l'API (`src/modules/stock/stock-rules.ts`) :
 * hors ligne, c'est l'appareil qui calcule l'état. À garder identique, avec les
 * mêmes tests. Quantités en unité de base, 3 décimales au plus.
 */
const MILLI = 1000;
const milli = (value: number): number => Math.round(value * MILLI);

export type StockState = "NORMAL" | "FAIBLE" | "EPUISE" | "NEGATIF";

export function stockState(quantite: number, seuilAlerte: number): StockState {
  const q = milli(quantite);
  if (q < 0) return "NEGATIF";
  if (q === 0) return "EPUISE";
  if (q <= milli(seuilAlerte)) return "FAIBLE";
  return "NORMAL";
}
