import type { PurchaseDetail, PurchasePayload } from "../api/schemas";
import type { LineDraft } from "./purchase-draft";

/** Ce que le formulaire sait et que le corps envoyé ne dit pas : noms des produits et du fournisseur. */
export interface PurchaseContext {
  lines: readonly LineDraft[];
  supplier: { id: string; nom: string } | null;
}

/** L'achat tel qu'on l'affiche en attendant que le serveur l'enregistre (sans numéro ACH-…). */
export function localPurchase(
  body: PurchasePayload & { id: string },
  context: PurchaseContext,
  author: string,
): PurchaseDetail {
  const now = new Date().toISOString();
  const lignes = body.lignes.map((line) => {
    const draft = context.lines.find((l) => l.product.id === line.productId);
    const packaging = draft?.packagings.find((p) => p.id === line.packagingId);
    const factor = packaging?.quantiteBase ?? 1;
    const quantite = Math.round(line.nbConditionnements * factor * 1000) / 1000;
    return {
      id: line.id ?? crypto.randomUUID(),
      productId: line.productId,
      nom: draft?.product.nom ?? "",
      unite: draft?.product.unite.nom ?? "",
      conditionnement: packaging?.nom ?? null,
      nbConditionnements: line.nbConditionnements,
      quantiteBaseParCond: factor,
      quantite,
      quantiteRecue: body.reception === undefined ? 0 : quantite,
      coutTotal: Math.round(line.nbConditionnements * line.coutConditionnement),
      coutUnitaire: Math.round(line.coutConditionnement / factor),
    };
  });
  const total = lignes.reduce((sum, line) => sum + line.coutTotal, 0);
  const paye = body.paiement?.montant ?? 0;
  return {
    id: body.id,
    numero: "",
    date: body.date ?? now.slice(0, 10),
    fournisseur: context.supplier,
    fournisseurLibre: context.supplier === null ? (body.fournisseurLibre ?? null) : null,
    totalMarchandise: total,
    paye,
    resteDu: Math.max(0, total - paye),
    statutPaiement: paye === 0 ? "NON_PAYE" : paye >= total ? "PAYE" : "PARTIEL",
    statutReception: body.reception === undefined ? "EN_ATTENTE" : "RECU",
    produits: lignes.length,
    createdAt: now,
    enAttente: true,
    notes: body.notes ?? null,
    creePar: author,
    lignes,
    receptions: [],
    paiements:
      body.paiement === undefined
        ? []
        : [{ id: body.id, ...body.paiement, occurredAt: now }],
  };
}
