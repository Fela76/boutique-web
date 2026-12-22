import {
  computeSaleTotals,
  SaleTotalsError,
  type PaymentMethod,
} from "@/lib/domain/sale-totals";
import type { BoutiqueDb, LocalSale } from "@/lib/offline/db";
import { resetCatalogIndex } from "@/lib/offline/local-catalog";
import { enqueue } from "@/lib/offline/outbox";
import { reserveReceiptNumber } from "@/lib/offline/receipt-counter";
import { baseQuantityOf, lineAmount, type CartLine } from "./cart";

export interface SaleDraft {
  userId: string;
  deviceId: string | null;
  /** Code de l'appareil (A1…) : préfixe du numéro de reçu. Absent : pas de numéro local (reçu provisoire). */
  deviceCode?: string | null;
  customer: { id: string; nom: string } | null;
  lignes: readonly CartLine[];
  /** Remise en GNF (0 si aucune). */
  remise: number;
  paiements: readonly { moyen: PaymentMethod; montant: number }[];
  /** Billets donnés par le client, pour calculer la monnaie. */
  especesDonnees?: number;
}

/** La vente ne peut pas être enregistrée telle quelle (la raison est un message métier). */
export class SaleRefusedError extends Error {
  constructor(readonly reason: "empty" | "customerRequired" | "invalid") {
    super(reason);
  }
}

/**
 * Enregistre une vente sur l'appareil, en une seule transaction Dexie : la vente,
 * le stock local qui baisse et l'opération à envoyer à l'API. Si une partie
 * échoue, rien n'est écrit (RG-02, SYN). Aucune barrière sur le stock : il peut
 * devenir négatif (RG-12).
 */
export async function recordSale(
  db: BoutiqueDb,
  draft: SaleDraft,
  now: Date = new Date(),
): Promise<LocalSale> {
  if (draft.lignes.length === 0) {
    throw new SaleRefusedError("empty");
  }
  if (draft.lignes.some((l) => l.prixUnitaire === null)) {
    throw new SaleRefusedError("invalid");
  }
  const paiements = draft.paiements.filter((p) => p.montant > 0);
  let totals;
  try {
    totals = computeSaleTotals({
      lignes: draft.lignes.map((l) => ({
        quantite: l.quantiteSaisie,
        prixUnitaire: l.prixUnitaire ?? 0,
      })),
      remise: draft.remise,
      paiements,
      ...(draft.especesDonnees !== undefined
        ? { especesDonnees: draft.especesDonnees }
        : {}),
    });
  } catch (error) {
    if (error instanceof SaleTotalsError) throw new SaleRefusedError("invalid");
    throw error;
  }
  if (totals.estACredit && draft.customer === null) {
    throw new SaleRefusedError("customerRequired");
  }

  const occurredAt = now.toISOString();
  const sale: LocalSale = {
    id: crypto.randomUUID(),
    userId: draft.userId,
    occurredAt,
    customerId: draft.customer?.id ?? null,
    customerNom: draft.customer?.nom ?? null,
    lignes: draft.lignes.map((l) => ({
      productId: l.productId,
      packagingId: l.packagingId,
      nom: l.nom,
      libelle: l.libelle,
      quantiteSaisie: l.quantiteSaisie,
      quantite: baseQuantityOf(l),
      prixUnitaire: l.prixUnitaire ?? 0,
      totalLigne: lineAmount(l),
      tarif: l.tarif,
    })),
    paiements,
    sousTotal: totals.sousTotal,
    remise: draft.remise,
    total: totals.total,
    montantRegle: totals.montantRegle,
    monnaieRendue: totals.monnaieRendue,
    resteDu: totals.resteDu,
  };

  const especes = paiements
    .filter((p) => p.moyen === "ESPECES")
    .reduce((sum, p) => sum + p.montant, 0);

  await db.transaction("rw", [db.sales, db.stock, db.outbox, db.meta], async () => {
    // Le numéro est réservé dans la même transaction que la vente : jamais de trou, jamais de doublon.
    if (draft.deviceCode !== undefined && draft.deviceCode !== null) {
      sale.numero = await reserveReceiptNumber(db, draft.deviceCode);
    }
    await db.sales.add(sale);
    for (const line of sale.lignes) {
      const row = await db.stock.get(line.productId);
      await db.stock.put({
        productId: line.productId,
        quantite: Math.round(((row?.quantite ?? 0) - line.quantite) * 1000) / 1000,
      });
    }
    await enqueue(db, {
      type: "sale.create",
      entityId: sale.id,
      userId: draft.userId,
      deviceId: draft.deviceId ?? "navigateur",
      occurredAt,
      // La vente est déjà encaissée : le prix payé part avec elle. S'il a changé entre-temps sur le
      // serveur, la vente garde ce prix et passe « à vérifier » (SYN-07).
      payload: {
        id: sale.id,
        ...(sale.numero !== undefined ? { numero: sale.numero } : {}),
        ...(sale.customerId !== null ? { customerId: sale.customerId } : {}),
        ...(sale.remise > 0 ? { remise: sale.remise } : {}),
        lignes: sale.lignes.map((l) => ({
          productId: l.productId,
          ...(l.packagingId !== null ? { packagingId: l.packagingId } : {}),
          quantiteSaisie: l.quantiteSaisie,
          prixUnitaire: l.prixUnitaire,
          tarif: l.tarif ?? "DETAIL",
        })),
        paiements: sale.paiements,
        ...(draft.especesDonnees !== undefined && draft.especesDonnees > especes
          ? { especesDonnees: draft.especesDonnees }
          : {}),
        occurredAt,
      },
    });
  });
  resetCatalogIndex();
  return sale;
}
