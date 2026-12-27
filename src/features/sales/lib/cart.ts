import { toBaseQuantity } from "@/lib/domain/packaging";
import {
  indicativePrice,
  isBelowMinimum,
  maxDiscountKeepingFloors,
  minimumPrice,
  type PricedPackaging,
  type PricedProduct,
  type Tarif,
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
  /** Le minimum du tarif de la ligne (celui de `minimums[tarif]`). */
  prixMin: number | null;
  /** Détail ou gros : le minimum que le vendeur ne descend pas, et ce que disent le reçu et les rapports. */
  tarif: Tarif;
  /** Le minimum de chaque tarif, calculé une fois : changer de tarif ne relit pas le catalogue. */
  minimums: Record<Tarif, number | null>;
  /** Le tarif a été choisi sur cette ligne : le choix global ne le change plus. */
  tarifChoisi: boolean;
  /** Coût d'une unité saisie ; `null` sur l'appareil d'un vendeur, ou coût inconnu. */
  cout: number | null;
  /** Le prix de vente enregistré (détail) de cette unité saisie ; `null` : aucun. */
  indicatif?: number | null;
  /** Le prix vient de la proposition (prix de vente ou minimum), pas du vendeur : il suit le tarif. */
  prixPropose?: boolean;
}

/**
 * Le prix proposé quand l'article entre au panier, ou quand son tarif change : le prix de vente
 * enregistré au détail ; au gros, le minimum gros (à défaut le prix de vente). Sans prix de vente,
 * le minimum du tarif. `null` : rien à proposer, le vendeur saisit le prix.
 */
function proposedPrice(
  indicatif: number | null,
  minimums: Record<Tarif, number | null>,
  tarif: Tarif,
): number | null {
  return tarif === "GROS" ? (minimums.GROS ?? indicatif) : (indicatif ?? minimums.DETAIL);
}

function priced(product: LocalProduct): PricedProduct {
  return {
    prixVente: product.prixVente,
    prixMin: product.prixMin ?? null,
    prixMinGros: product.prixMinGros ?? null,
  };
}

function costOf(product: LocalProduct, quantiteBase: number): number | null {
  const cout = product.coutRevient ?? 0;
  return cout > 0 ? Math.round(cout * quantiteBase) : null;
}

export function cartKey(productId: string, packagingId: string | null): string {
  return packagingId === null ? productId : `${productId}|${packagingId}`;
}

function minimumsOf(
  product: LocalProduct,
  packaging: PricedPackaging | null,
): Record<Tarif, number | null> {
  return {
    DETAIL: minimumPrice(priced(product), packaging, "DETAIL"),
    GROS: minimumPrice(priced(product), packaging, "GROS"),
  };
}

/**
 * La ligne à ajouter pour un produit (et son conditionnement), au tarif en cours du panier.
 * Le prix de vente enregistré est proposé ; le vendeur peut le changer. Sans prix : à saisir.
 */
export function newCartLine(
  product: LocalProduct,
  unit: { nom: string; decimale: boolean } | null,
  packaging: LocalPackaging | null,
  tarif: Tarif = "DETAIL",
): CartLine {
  const unitName = unit?.nom ?? "";
  if (packaging === null) {
    const minimums = minimumsOf(product, null);
    const indicatif = indicativePrice(priced(product), null);
    const proposed = proposedPrice(indicatif, minimums, tarif);
    return {
      key: cartKey(product.id, null),
      productId: product.id,
      packagingId: null,
      nom: product.nom,
      libelle: unitName,
      quantiteBase: 1,
      decimal: unit?.decimale ?? false,
      quantiteSaisie: 1,
      prixUnitaire: proposed,
      indicatif,
      prixPropose: proposed !== null,
      prixMin: minimums[tarif],
      tarif,
      minimums,
      tarifChoisi: false,
      cout: costOf(product, 1),
    };
  }
  const pack: PricedPackaging = {
    quantiteBase: packaging.quantiteBase,
    prixVente: packaging.prixVente,
    prixMin: packaging.prixMin ?? null,
    prixMinGros: packaging.prixMinGros ?? null,
  };
  const minimums = minimumsOf(product, pack);
  const indicatif = indicativePrice(priced(product), pack);
  const proposed = proposedPrice(indicatif, minimums, tarif);
  return {
    key: cartKey(product.id, packaging.id),
    productId: product.id,
    packagingId: packaging.id,
    nom: product.nom,
    libelle: `${packaging.nom} de ${packaging.quantiteBase}`,
    quantiteBase: packaging.quantiteBase,
    decimal: false,
    quantiteSaisie: 1,
    prixUnitaire: proposed,
    indicatif,
    prixPropose: proposed !== null,
    prixMin: minimums[tarif],
    tarif,
    minimums,
    tarifChoisi: false,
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

/** La ligne au nouveau tarif : son minimum change, et son prix aussi tant que c'est une proposition. */
function withTarif(line: CartLine, tarif: Tarif): CartLine {
  const next = { ...line, tarif, prixMin: line.minimums[tarif] };
  if (line.prixPropose !== true) return next;
  const proposed = proposedPrice(line.indicatif ?? null, line.minimums, tarif);
  return { ...next, prixUnitaire: proposed, prixPropose: proposed !== null };
}

/** Le tarif d'une seule ligne : c'est un choix du vendeur, le choix global ne le change plus. */
export function setLineTarif(
  lines: readonly CartLine[],
  key: string,
  tarif: Tarif,
): CartLine[] {
  return lines.map((l) =>
    l.key === key ? { ...withTarif(l, tarif), tarifChoisi: true } : l,
  );
}

/** Le tarif de tout le panier, sauf les lignes dont le tarif a été choisi une à une. */
export function setCartTarif(lines: readonly CartLine[], tarif: Tarif): CartLine[] {
  return lines.map((l) => (l.tarifChoisi ? l : withTarif(l, tarif)));
}

/** Le prix négocié d'une ligne. */
export function setPrice(
  lines: readonly CartLine[],
  key: string,
  price: number,
): CartLine[] {
  return lines.map((l) =>
    l.key === key ? { ...l, prixUnitaire: price, prixPropose: false } : l,
  );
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
