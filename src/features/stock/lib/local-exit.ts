import type { ExitPayload, Movement, ProductChoice } from "../api/schemas";

/** La sortie telle qu'on l'affiche en attendant que le serveur l'enregistre. */
export function localExit(
  id: string,
  payload: ExitPayload,
  product: ProductChoice,
  user: { id: string; nom: string } | undefined,
): Movement {
  const cost = product.coutRevient ?? product.prixAchat ?? 0;
  return {
    id,
    type: "SORTIE",
    quantite: -payload.quantite,
    stockAvant: product.stock,
    stockApres: Math.round((product.stock - payload.quantite) * 1000) / 1000,
    coutUnitaire: cost,
    valeur: -Math.round(payload.quantite * cost),
    motif: payload.motif,
    precision: payload.precision ?? null,
    refType: null,
    refId: null,
    annuleMouvementId: null,
    annuleParId: null,
    annulable: false,
    produit: {
      id: product.id,
      nom: product.nom,
      unite: product.unite.nom,
      decimale: product.unite.decimale,
    },
    utilisateur: { id: user?.id ?? "", nom: user?.nom ?? "" },
    appareil: null,
    occurredAt: new Date().toISOString(),
  };
}
