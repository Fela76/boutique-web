import type { Reorder } from "../api/schemas";

type Group = Reorder["groupes"][number];

/**
 * « Créer l'achat » depuis À commander : l'adresse du nouvel achat, déjà prérempli
 * avec le fournisseur du groupe et, par produit, `produit~conditionnement~quantité`
 * (conditionnement vide : l'unité de base). Le formulaire d'achat relit ces lignes.
 */
export function purchaseHref(group: Group): string {
  const lines = group.lignes
    .map((line) =>
      [
        line.productId,
        line.proposition.conditionnement?.id ?? "",
        String(line.proposition.quantite),
      ].join("~"),
    )
    .join(",");
  const supplier =
    group.fournisseurId === null ? "" : `fournisseur=${group.fournisseurId}&`;
  return `/achats/nouveau?${supplier}l=${lines}`;
}
