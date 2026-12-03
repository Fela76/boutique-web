"use client";

import { MessageCircle, Printer } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { Button } from "@/components/ui/button";
import { getDb, type LocalSale } from "@/lib/offline/db";
import { useBoutiqueInfo } from "../api/useBoutiqueInfo";
import { receiptText, whatsappLink, type PaymentLabels } from "../lib/receipt";
import { Receipt, type ReceiptFormat } from "./Receipt";

/** Le reçu affiché après la vente, avec Imprimer, PDF et WhatsApp. */
export function ReceiptView({
  sale,
  seller,
  numero = null,
}: {
  sale: LocalSale;
  seller: string | null;
  /** Le numéro définitif donné par le serveur ; absent : reçu provisoire. */
  numero?: string | null;
}) {
  const t = useTranslations("vente.recu");
  const tt = useTranslations("paiement");
  const shop = useBoutiqueInfo();
  const [format, setFormat] = useState<ReceiptFormat>("ticket");
  const phone = useLiveQuery(
    async () =>
      sale.customerId === null
        ? null
        : ((await getDb().customers.get(sale.customerId))?.telephone ?? null),
    [sale.customerId],
    null,
  );
  const labels: PaymentLabels = {
    ESPECES: tt("moyens.ESPECES"),
    ORANGE_MONEY: tt("moyens.ORANGE_MONEY"),
    MTN_MOMO: tt("moyens.MTN_MOMO"),
  };
  const text = receiptText(sale, shop, labels, t("titreCourt"));

  return (
    <div className="flex flex-col gap-4">
      <Receipt sale={sale} shop={shop} seller={seller} format={format} numero={numero} />
      <ChoiceChips
        label={t("format")}
        options={[
          { value: "ticket", label: t("ticket") },
          { value: "a4", label: t("a4") },
        ]}
        value={format}
        onChange={setFormat}
      />
      <div className="flex flex-wrap gap-2">
        <Button className="h-11 gap-2" variant="outline" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden />
          {t("imprimer")}
        </Button>
        {/* Le PDF se fait par la fenêtre d'impression (« Enregistrer en PDF ») : même rendu, rien à installer. */}
        <Button className="h-11" variant="outline" onClick={() => window.print()}>
          {t("pdf")}
        </Button>
        <Button
          className="h-11 gap-2"
          variant="outline"
          onClick={() =>
            window.open(whatsappLink(text, phone), "_blank", "noopener,noreferrer")
          }
        >
          <MessageCircle className="size-4" aria-hidden />
          {t("whatsapp")}
        </Button>
      </div>
    </div>
  );
}
