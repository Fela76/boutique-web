"use client";

import { ReceiptPreview } from "@/features/sales/components/ReceiptPreview";
import type { ReceiptShop } from "@/features/sales/lib/receipt";
import { ReceiptSection } from "@/features/settings/components/ReceiptSection";

/** La page compose deux fonctionnalités : l'écran des réglages et l'aperçu du reçu (un dossier `features` n'importe pas un autre). */
export default function RecuPage() {
  return (
    <ReceiptSection
      renderPreview={(boutique, values) => {
        const shop: ReceiptShop = {
          nom: boutique.nom,
          slogan: boutique.slogan,
          adresse: boutique.adresse,
          quartier: boutique.quartier,
          ville: boutique.ville,
          telephone: boutique.telephone,
          telephone2: boutique.telephone2,
          whatsapp: boutique.whatsapp,
          rccm: boutique.rccm,
          nif: boutique.nif,
          logoUrl: boutique.logoUrl,
          numeroMarchand: boutique.numeroMarchand,
          messageRecu: values.messageRecu === "" ? null : values.messageRecu,
          largeurMm: values.recuLargeurMm,
          affiche: {
            logo: values.recuAfficheLogo,
            adresse: values.recuAfficheAdresse,
            telephones: values.recuAfficheTelephones,
            legal: values.recuAfficheLegal,
            qr: values.recuAfficheQr,
          },
        };
        return <ReceiptPreview shop={shop} />;
      }}
    />
  );
}
