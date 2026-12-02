import type { Movement } from "@/features/stock/api/schemas";

/** Un mouvement de stock de test : une sortie de 3 pièces de savon, modifiable. */
export function movement(partial: Partial<Movement> & { id: string }): Movement {
  return {
    type: "SORTIE",
    quantite: -3,
    stockAvant: 10,
    stockApres: 7,
    coutUnitaire: 1000,
    valeur: -3000,
    motif: "PRODUIT_ENDOMMAGE",
    precision: null,
    refType: null,
    refId: null,
    annuleMouvementId: null,
    annuleParId: null,
    annulable: true,
    produit: { id: "p1", nom: "Savon Lux", unite: "pièce", decimale: false },
    utilisateur: { id: "u1", nom: "Fodé" },
    appareil: null,
    occurredAt: "2026-12-01T10:15:00.000Z",
    ...partial,
  };
}
