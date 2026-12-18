import { formatDateTime, formatGNF, formatQuantity } from "@/lib/format";
import type { LocalSale } from "@/lib/offline/db";
import { repaymentView } from "./repayments";

export interface ReceiptShop {
  nom: string;
  adresse: string | null;
  telephone: string | null;
}

export type PaymentLabels = Record<LocalSale["paiements"][number]["moyen"], string>;

/**
 * Ce que le QR code contient : le numéro de reçu quand le serveur l'a donné, sinon
 * l'identifiant de la vente (reçu provisoire). Les deux ouvrent la vente (HIS-01).
 */
export function receiptQrValue(sale: { id: string; numero?: string | null }): string {
  return sale.numero ?? sale.id;
}

/** Référence courte lisible quand le numéro n'est pas encore attribué. */
export function provisionalRef(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

/** Le reçu en texte : celui qu'on envoie par WhatsApp. */
export function receiptText(
  sale: LocalSale,
  shop: ReceiptShop | undefined,
  labels: PaymentLabels,
  title: string,
): string {
  const repayment = repaymentView(sale);
  const lines = [
    `*${shop?.nom ?? "Boutik"}*`,
    `${title} ${provisionalRef(sale.id)} · ${formatDateTime(sale.occurredAt)}`,
    "",
    ...sale.lignes.map(
      (l) =>
        `${l.nom} (${l.libelle}) ${formatQuantity(l.quantiteSaisie)} × ${formatGNF(l.prixUnitaire)} = ${formatGNF(l.totalLigne)}`,
    ),
    "",
    ...(sale.remise > 0 ? [`Remise : ${formatGNF(sale.remise)}`] : []),
    `*Total : ${formatGNF(sale.total)}*`,
    ...sale.paiements.map((p) => `${labels[p.moyen]} : ${formatGNF(p.montant)}`),
    ...(sale.monnaieRendue > 0 ? [`Monnaie : ${formatGNF(sale.monnaieRendue)}`] : []),
    ...(sale.resteDu > 0 ? [`Reste dû : ${formatGNF(sale.resteDu)}`] : []),
    ...(sale.resteDu > 0 && repayment.rembourse > 0
      ? [
          `Remboursé : ${formatGNF(repayment.rembourse)}`,
          repayment.soldee
            ? "Vente soldée"
            : `Reste à payer : ${formatGNF(repayment.reste)}`,
        ]
      : []),
  ];
  return lines.join("\n");
}

/** Lien WhatsApp : vers le client si on a son téléphone (chiffres seuls), sinon au choix. */
export function whatsappLink(text: string, phone: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  const base = digits === "" ? "https://wa.me/" : `https://wa.me/${digits}`;
  return `${base}?text=${encodeURIComponent(text)}`;
}
