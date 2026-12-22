import { APP_NAME } from "@/lib/app-info";
import { formatDateTime, formatGNF, formatQuantity } from "@/lib/format";
import type { LocalSale } from "@/lib/offline/db";
import { repaymentView } from "./repayments";

/** Ce que le reçu imprime ou masque (Réglages > Reçu). */
export interface ReceiptDisplay {
  logo: boolean;
  adresse: boolean;
  telephones: boolean;
  legal: boolean;
  qr: boolean;
}

export const DEFAULT_RECEIPT_DISPLAY: ReceiptDisplay = {
  logo: true,
  adresse: true,
  telephones: true,
  legal: false,
  qr: true,
};

/** La boutique telle que le reçu la montre ; les champs ajoutés par les réglages sont facultatifs. */
export interface ReceiptShop {
  nom: string;
  adresse: string | null;
  telephone: string | null;
  slogan?: string | null;
  quartier?: string | null;
  ville?: string | null;
  telephone2?: string | null;
  whatsapp?: string | null;
  rccm?: string | null;
  nif?: string | null;
  logoUrl?: string | null;
  messageRecu?: string | null;
  numeroMarchand?: string | null;
  largeurMm?: number;
  affiche?: ReceiptDisplay;
}

export interface ReceiptHeader {
  name: string;
  tagline: string | null;
  logo: string | null;
  address: string | null;
  phones: string[];
  legal: string[];
}

const filled = (value: string | null | undefined): value is string =>
  value !== null && value !== undefined && value.trim() !== "";

/** L'en-tête du reçu : ce qui est affiché dépend des cases cochées dans les Réglages. */
export function receiptHeader(shop: ReceiptShop | undefined): ReceiptHeader {
  const show = shop?.affiche ?? DEFAULT_RECEIPT_DISPLAY;
  const place = [shop?.adresse, shop?.quartier, shop?.ville].filter(filled).join(", ");
  return {
    name: shop?.nom ?? APP_NAME,
    tagline: filled(shop?.slogan) ? shop.slogan : null,
    logo: show.logo && filled(shop?.logoUrl) ? shop.logoUrl : null,
    address: show.adresse && place !== "" ? place : null,
    phones: show.telephones
      ? [
          shop?.telephone,
          shop?.telephone2,
          shop?.whatsapp ? `WhatsApp ${shop.whatsapp}` : null,
        ].filter(filled)
      : [],
    legal: show.legal
      ? [
          shop?.rccm ? `RCCM ${shop.rccm}` : null,
          shop?.nif ? `NIF ${shop.nif}` : null,
        ].filter(filled)
      : [],
  };
}

/** Le numéro marchand ne sert que pour un paiement mobile : il est imprimé dans ce cas seulement. */
export function merchantNumberFor(
  shop: ReceiptShop | undefined,
  sale: Pick<LocalSale, "paiements">,
): string | null {
  const mobile = sale.paiements.some((p) => p.moyen !== "ESPECES" && p.montant > 0);
  return mobile && filled(shop?.numeroMarchand) ? shop.numeroMarchand : null;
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
  const header = receiptHeader(shop);
  const merchant = merchantNumberFor(shop, sale);
  const lines = [
    `*${header.name}*`,
    ...(header.address !== null ? [header.address] : []),
    ...header.phones,
    ...header.legal,
    `${title} ${sale.numero ?? provisionalRef(sale.id)} · ${formatDateTime(sale.occurredAt)}`,
    "",
    ...sale.lignes.map(
      (l) =>
        `${l.nom} (${l.libelle}${l.tarif === "GROS" ? ", gros" : ""}) ${formatQuantity(l.quantiteSaisie)} × ${formatGNF(l.prixUnitaire)} = ${formatGNF(l.totalLigne)}`,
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
    ...(merchant !== null ? [`N° marchand : ${merchant}`] : []),
    ...(filled(shop?.messageRecu) ? ["", shop.messageRecu] : []),
  ];
  return lines.join("\n");
}

/** Lien WhatsApp : vers le client si on a son téléphone (chiffres seuls), sinon au choix. */
export function whatsappLink(text: string, phone: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  const base = digits === "" ? "https://wa.me/" : `https://wa.me/${digits}`;
  return `${base}?text=${encodeURIComponent(text)}`;
}
