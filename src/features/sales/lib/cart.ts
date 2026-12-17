import { toBaseQuantity } from "@/lib/domain/packaging";
import {
  indicativePrice,
  isBelowMinimum,
  maxDiscountKeepingFloors,
  minimumPrice,
  type PricedPackaging,
  type PricedProduct,
} from "@/lib/domain/sale-price";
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
  /** Le prix négocié d'une unité saisie ; `null` : pas encore de prix, à saisir. */
  prixUnitaire: number | null;
  /** Le prix proposé par la fiche. */
  prixIndicatif: number | null;
  prixMin: number | null;
  /** Coût d'une unité saisie ; `null` sur l'appareil d'un vendeur, ou coût inconnu. */
  cout: number | null;
}

function priced(product: LocalProduct): PricedProduct {
  return { prixVente: product.prixVente, prixMin: product.prixMin ?? null };
}

function costOf(product: LocalProduct, quantiteBase: number): number | null {
  const cout = product.coutRevient ?? 0;
  return cout > 0 ? Math.round(cout * quantiteBase) : null;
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
      prixUnitaire: indicativePrice(priced(product), null),
      prixIndicatif: indicativePrice(priced(product), null),
      prixMin: minimumPrice(priced(product), null),
      cout: costOf(product, 1),
    };
  }
  const pack: PricedPackaging = {
    quantiteBase: packaging.quantiteBase,
    prixVente: packaging.prixVente,
    prixMin: packaging.prixMin ?? null,
  };
  return {
    key: cartKey(product.id, packaging.id),
    productId: product.id,
    packagingId: packaging.id,
    nom: product.nom,
    libelle: `${packaging.nom} de ${packaging.quantiteBase}`,
    quantiteBase: packaging.quantiteBase,
    decimal: false,
    quantiteSaisie: 1,
    prixUnitaire: indicativePrice(priced(product), pack),
    prixIndicatif: indicativePrice(priced(product), pack),
    prixMin: minimumPrice(priced(product), pack),
    cout: costOf(product, packaging.quantiteBase),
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

/** Le prix négocié d'une ligne. */
export function setPrice(
  lines: readonly CartLine[],
  key: string,
  price: number,
): CartLine[] {
  return lines.map((l) => (l.key === key ? { ...l, prixUnitaire: price } : l));
}

/** Peut-on encaisser ce panier ? Chaque ligne a un prix ; un vendeur reste au-dessus des minimums. */
export function cartBlock(
  lines: readonly CartLine[],
  isAdmin: boolean,
): { reason: "noPrice" | "belowMin"; nom: string } | null {
  for (const line of lines) {
    if (line.prixUnitaire === null) return { reason: "noPrice", nom: line.nom };
    if (!isAdmin && isBelowMinimum(line.prixUnitaire, line.prixMin))
      return { reason: "belowMin", nom: line.nom };
  }
  return null;
}

/** La plus grosse remise qui ne fait passer aucun article sous son minimum. */
export function maxDiscountAboveMinimums(lines: readonly CartLine[]): number {
  return maxDiscountKeepingFloors(
    cartSubtotal(lines),
    lines.map((l) => ({ prixUnitaire: l.prixUnitaire ?? 0, plancher: l.prixMin })),
  );
}

/** La plus grosse remise qui ne fait vendre aucun article à perte (admin). */
export function maxDiscountAboveCost(lines: readonly CartLine[]): number {
  return maxDiscountKeepingFloors(
    cartSubtotal(lines),
    lines.map((l) => ({ prixUnitaire: l.prixUnitaire ?? 0, plancher: l.cout })),
  );
}

export function removeLine(lines: readonly CartLine[], key: string): CartLine[] {
  return lines.filter((l) => l.key !== key);
}

/** Ce qui sort du stock, en unités de base. */
export function baseQuantityOf(line: CartLine): number {
  return toBaseQuantity(line.quantiteSaisie, line.quantiteBase);
}

export function lineAmount(line: CartLine): number {
  return lineTotal({
    quantite: line.quantiteSaisie,
    prixUnitaire: line.prixUnitaire ?? 0,
  });
}

export function cartSubtotal(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + lineAmount(line), 0);
}

function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000;
}
