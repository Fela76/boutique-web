import { packagingSalePrice, toBaseQuantity } from "@/lib/domain/packaging";
import { lineTotal } from "@/lib/domain/sale-totals";
import type { LocalPackaging, LocalProduct } from "@/lib/offline/db";

/** Une ligne du panier : un produit, vendu à l'unité de base ou en conditionnement. */
export interface CartLine {
  /** `produit` ou `produit|conditionnement` : deux ajouts du même article se cumulent. */
  key: string;
  productId: string;
  packagingId: string | null;
  nom: string;
  /** « pièce », « kg » ou « Carton de 24 ». */
  libelle: string;
  /** Contenu d'un conditionnement en unités de base (1 pour l'unité de base). */
  quantiteBase: number;
  /** Seule l'unité de base d'une unité qui se divise (kg, litre) accepte les décimales. */
  decimal: boolean;
  quantiteSaisie: number;
  prixUnitaire: number;
}

export function cartKey(productId: string, packagingId: string | null): string {
  return packagingId === null ? productId : `${productId}|${packagingId}`;
}

/** La ligne à ajouter pour un produit (et son conditionnement), au prix du catalogue. */
export function newCartLine(
  product: LocalProduct,
  unit: { nom: string; decimale: boolean } | null,
  packaging: LocalPackaging | null,
): CartLine {
  const unitName = unit?.nom ?? "";
  if (packaging === null) {
    return {
      key: cartKey(product.id, null),
      productId: product.id,
      packagingId: null,
      nom: product.nom,
      libelle: unitName,
      quantiteBase: 1,
      decimal: unit?.decimale ?? false,
      quantiteSaisie: 1,
      prixUnitaire: product.prixVente,
    };
  }
  return {
    key: cartKey(product.id, packaging.id),
    productId: product.id,
    packagingId: packaging.id,
    nom: product.nom,
    libelle: `${packaging.nom} de ${packaging.quantiteBase}`,
    quantiteBase: packaging.quantiteBase,
    decimal: false,
    quantiteSaisie: 1,
    prixUnitaire: packagingSalePrice(
      packaging.quantiteBase,
      product.prixVente,
      packaging.prixVente,
    ),
  };
}

/**
 * Ajoute un article en tête du panier : le dernier ajouté se voit toujours en haut.
 * S'il y est déjà, sa quantité augmente de 1 et sa ligne remonte.
 */
export function addToCart(lines: readonly CartLine[], line: CartLine): CartLine[] {
  const existing = lines.find((l) => l.key === line.key);
  const first =
    existing === undefined
      ? line
      : { ...existing, quantiteSaisie: roundQuantity(existing.quantiteSaisie + 1) };
  return [first, ...lines.filter((l) => l.key !== line.key)];
}

/** Change la quantité d'une ligne ; une quantité nulle ou absente retire la ligne. */
export function setQuantity(
  lines: readonly CartLine[],
  key: string,
  quantity: number | null,
): CartLine[] {
  if (quantity === null || quantity <= 0) {
    return lines.filter((l) => l.key !== key);
  }
  return lines.map((l) => (l.key === key ? { ...l, quantiteSaisie: quantity } : l));
}

export function removeLine(lines: readonly CartLine[], key: string): CartLine[] {
  return lines.filter((l) => l.key !== key);
}

/** Ce qui sort du stock, en unités de base. */
export function baseQuantityOf(line: CartLine): number {
  return toBaseQuantity(line.quantiteSaisie, line.quantiteBase);
}

export function lineAmount(line: CartLine): number {
  return lineTotal({ quantite: line.quantiteSaisie, prixUnitaire: line.prixUnitaire });
}

export function cartSubtotal(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + lineAmount(line), 0);
}

function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000;
}
