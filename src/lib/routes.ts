/**
 * Adresses d'une vente et d'un produit. Ce sont des pages statiques avec `?id=` : une seule
 * copie dans le service worker les ouvre toutes hors ligne, ce que `/ventes/[id]` ne permet pas.
 */
export const saleHref = (id: string): string =>
  `/ventes/detail?id=${encodeURIComponent(id)}`;
export const productHref = (id: string): string =>
  `/produits/fiche?id=${encodeURIComponent(id)}`;
