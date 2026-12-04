"use client";

import { FileText, MessageCircle, Printer, type LucideIcon } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { cn } from "@/lib/utils";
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
      <div className="grid grid-cols-3 gap-2.5">
        <ActionTile icon={Printer} label={t("imprimer")} onClick={() => window.print()} />
        {/* Le PDF se fait par la fenêtre d'impression (« Enregistrer en PDF ») : même rendu, rien à installer. */}
        <ActionTile icon={FileText} label={t("pdf")} onClick={() => window.print()} />
        <ActionTile
          icon={MessageCircle}
          label={t("whatsapp")}
          brand
          onClick={() =>
            window.open(whatsappLink(text, phone), "_blank", "noopener,noreferrer")
          }
        />
      </div>
    </div>
  );
}

function ActionTile({
  icon: Icon,
  label,
  brand = false,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  brand?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "press flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-[22px] text-sm font-semibold shadow-card",
        brand
          ? "bg-brand-whatsapp text-black"
          : "border border-border bg-card text-foreground",
      )}
    >
      <Icon className="size-5" aria-hidden />
      {label}
    </button>
  );
}
