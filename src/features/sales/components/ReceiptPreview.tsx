"use client";

import { useTranslations } from "next-intl";
import type { LocalSale } from "@/lib/offline/db";
import type { ReceiptShop } from "../lib/receipt";
import { Receipt } from "./Receipt";

/** Une vente d'exemple pour l'aperçu du reçu dans les Réglages : mêmes lignes qu'un vrai reçu. */
function sampleSale(names: [string, string]): LocalSale {
  return {
    id: "00000000-0000-4000-8000-000000000000",
    userId: "exemple",
    occurredAt: new Date("2026-12-19T10:30:00Z").toISOString(),
    customerId: null,
    customerNom: null,
    lignes: [
      {
        productId: "p1",
        packagingId: null,
        nom: names[0],
        libelle: "pièce",
        quantiteSaisie: 2,
        quantite: 2,
        prixUnitaire: 2_500,
        totalLigne: 5_000,
      },
      {
        productId: "p2",
        packagingId: null,
        nom: names[1],
        libelle: "pièce",
        quantiteSaisie: 1,
        quantite: 1,
        prixUnitaire: 7_500,
        totalLigne: 7_500,
      },
    ],
    paiements: [{ moyen: "ORANGE_MONEY", montant: 12_500 }],
    sousTotal: 12_500,
    remise: 0,
    total: 12_500,
    montantRegle: 12_500,
    monnaieRendue: 0,
    resteDu: 0,
  };
}

/**
 * Le reçu tel que les réglages le dessineraient, avec une vente d'exemple. Les largeurs 58 et 80 mm
 * se voient à l'écran : le ticket étroit est un peu plus étroit.
 */
export function ReceiptPreview({ shop }: { shop: ReceiptShop }) {
  const t = useTranslations("vente.recu");
  return (
    <div
      className="mx-auto w-full"
      style={{ maxWidth: shop.largeurMm === 58 ? "15rem" : "20rem" }}
    >
      <Receipt
        sale={sampleSale([t("exempleArticle1"), t("exempleArticle2")])}
        shop={shop}
        seller={null}
        format="ticket"
        numero="A1-000123"
      />
    </div>
  );
}
