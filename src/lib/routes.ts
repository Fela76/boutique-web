/**
 * Adresses des fiches (vente, produit, client, achat…). Ce sont des pages statiques avec `?id=` : une seule
 * copie dans le service worker les ouvre toutes hors ligne, ce que `/ventes/[id]` ne permet pas.
 */
export const saleHref = (id: string): string =>
  `/ventes/detail?id=${encodeURIComponent(id)}`;
export const productHref = (id: string): string =>
  `/produits/fiche?id=${encodeURIComponent(id)}`;

export const customerHref = (id: string): string =>
  `/clients/fiche?id=${encodeURIComponent(id)}`;

export const productEditHref = (id: string): string =>
  `/produits/fiche/modifier?id=${encodeURIComponent(id)}`;

export const customerEditHref = (id: string): string =>
  `/clients/fiche/modifier?id=${encodeURIComponent(id)}`;

export const supplierEditHref = (id: string): string =>
  `/fournisseurs/fiche/modifier?id=${encodeURIComponent(id)}`;

export const receptionHref = (id: string): string =>
  `/achats/fiche/receptionner?id=${encodeURIComponent(id)}`;

export const purchaseHref = (id: string): string =>
  `/achats/fiche?id=${encodeURIComponent(id)}`;

export const purchaseEditHref = (id: string): string =>
  `/achats/fiche/modifier?id=${encodeURIComponent(id)}`;

export const supplierHref = (id: string): string =>
  `/fournisseurs/fiche?id=${encodeURIComponent(id)}`;

export const expenseHref = (id: string): string =>
  `/depenses/fiche?id=${encodeURIComponent(id)}`;

export const expenseEditHref = (id: string): string =>
  `/depenses/fiche/modifier?id=${encodeURIComponent(id)}`;

export const inventoryHref = (id: string): string =>
  `/stock/inventaires/fiche?id=${encodeURIComponent(id)}`;

export const movementHref = (id: string): string =>
  `/stock/mouvements/fiche?id=${encodeURIComponent(id)}`;
