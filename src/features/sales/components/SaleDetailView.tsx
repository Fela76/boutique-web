"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Check, Clock, FileText, MessageCircle, Printer, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { flushSync } from "react-dom";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatDateTime, formatGNF, formatQuantity } from "@/lib/format";
import { getDb, type LocalSale } from "@/lib/offline/db";
import { cn } from "@/lib/utils";
import { useBoutiqueInfo } from "../api/useBoutiqueInfo";
import {
  receiptQrValue,
  receiptText,
  whatsappLink,
  type PaymentLabels,
} from "../lib/receipt";
import { repaymentView } from "../lib/repayments";
import { Receipt, useQrImage, type ReceiptFormat } from "./Receipt";

export type SaleStatus = "synchronisee" | "enAttente" | "annulee";

/**
 * Détail d'une vente tel que le design le montre : carte héros (vendeur, état, total), lignes,
 * Réimprimer / PDF / WhatsApp, QR du reçu. Le reçu papier reste dans la page, caché à l'écran,
 * et sort seul à l'impression.
 */
export function SaleDetailView({
  sale,
  seller,
  numero = null,
  status,
}: {
  sale: LocalSale;
  seller: string | null;
  numero?: string | null;
  status: SaleStatus;
}) {
  const t = useTranslations("ventesJour.detail");
  const tr = useTranslations("vente.recu");
  const tt = useTranslations("paiement");
  const shop = useBoutiqueInfo();
  const [printFormat, setPrintFormat] = useState<ReceiptFormat>("ticket");
  /** Ticket (80 mm) pour une imprimante à tickets ; A4 centrée pour le PDF et les imprimantes de bureau. */
  function printAs(format: ReceiptFormat): void {
    flushSync(() => setPrintFormat(format));
    window.print();
  }
  const qr = useQrImage(receiptQrValue({ id: sale.id, numero }));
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
  const methods = [...new Set(sale.paiements.map((p) => labels[p.moyen]))].join(", ");
  const articles = sale.lignes.length;
  const text = receiptText(sale, shop, labels, tr("titreCourt"));
  const cancelled = status === "annulee";
  const repayment = repaymentView(sale);

  return (
    <div className="flex flex-col gap-3.5">
      <section className="hero-surface rounded-card p-4 shadow-card">
        <div className="relative flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-[13px]">
              {[seller, sale.customerNom]
                .filter((x) => x !== null && x !== "")
                .join(" · ")}
            </p>
            <StatusBadge
              tone={
                cancelled ? "neutral" : status === "enAttente" ? "warning" : "success"
              }
            >
              {cancelled ? (
                <X className="mr-1 size-3.5" aria-hidden />
              ) : status === "enAttente" ? (
                <Clock className="mr-1 size-3.5" aria-hidden />
              ) : (
                <Check className="mr-1 size-3.5" aria-hidden />
              )}
              {t(`etat.${status}`)}
            </StatusBadge>
          </div>
          <p
            className={cn(
              "text-[34px] font-extrabold leading-tight tabular-nums text-white",
              cancelled && "line-through opacity-80",
            )}
          >
            {formatGNF(sale.total)}
          </p>
          <p className="text-[13px]">
            {[t("articles", { count: articles }), methods]
              .filter((x) => x !== "")
              .join(" · ")}
          </p>
        </div>
      </section>

      <section className="rounded-card border border-border bg-card px-3.5 shadow-card">
        <ul className="divide-y divide-border">
          {sale.lignes.map((line, index) => (
            <li key={index} className="flex justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block font-semibold">{line.nom}</span>
                <span className="block text-[13px] tabular-nums text-muted-foreground">
                  {formatQuantity(line.quantiteSaisie)} × {formatGNF(line.prixUnitaire)}
                  {line.libelle !== "" ? ` · ${line.libelle}` : ""}
                  {line.tarif === "GROS" ? ` · ${tr("gros")}` : ""}
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatGNF(line.totalLigne)}
              </span>
            </li>
          ))}
          {sale.remise > 0 ? (
            <li className="flex justify-between py-3 text-success">
              <span>{tr("remise")}</span>
              <span className="tabular-nums">−{formatGNF(sale.remise)}</span>
            </li>
          ) : null}
          {sale.paiements.map((payment, index) => (
            <li
              key={`p${index}`}
              className="flex justify-between py-3 text-muted-foreground"
            >
              <span>{labels[payment.moyen]}</span>
              <span className="tabular-nums">{formatGNF(payment.montant)}</span>
            </li>
          ))}
          {sale.resteDu > 0 ? (
            <li className="flex justify-between py-3 font-bold text-destructive">
              <span>{tr("resteDu")}</span>
              <span className="tabular-nums">{formatGNF(sale.resteDu)}</span>
            </li>
          ) : null}
          {(sale.remboursements ?? []).map((repayment, index) => (
            <li
              key={`r${index}`}
              className="flex justify-between gap-3 py-3 text-success"
            >
              <span className="min-w-0">
                {tr("remboursementLe", { date: formatDateTime(repayment.le) })}
                <span className="block text-[13px] text-muted-foreground">
                  {labels[repayment.moyen]}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">
                −{formatGNF(repayment.montant)}
              </span>
            </li>
          ))}
          {sale.resteDu > 0 && repayment.rembourse > 0 ? (
            <li
              className={cn(
                "flex justify-between py-3 font-bold",
                repayment.soldee ? "text-success" : "text-destructive",
              )}
            >
              <span>{repayment.soldee ? tr("soldee") : tr("resteAPayer")}</span>
              <span className="tabular-nums">{formatGNF(repayment.reste)}</span>
            </li>
          ) : null}
        </ul>
      </section>

      <div className="grid grid-cols-3 gap-2">
        <ActionPill
          icon={Printer}
          label={t("reimprimer")}
          onClick={() => printAs("ticket")}
        />
        {/* Le PDF : page A4 par la fenêtre d'impression (« Enregistrer en PDF »). */}
        <ActionPill icon={FileText} label={tr("pdf")} onClick={() => printAs("a4")} />
        <ActionPill
          icon={MessageCircle}
          label={tr("whatsapp")}
          brand
          onClick={() =>
            window.open(whatsappLink(text, phone), "_blank", "noopener,noreferrer")
          }
        />
      </div>

      {qr !== null ? (
        <section className="flex items-center gap-3.5 rounded-card border border-border bg-card p-3.5 shadow-card">
          {/* eslint-disable-next-line @next/next/no-img-element -- QR généré sur l'appareil (data:) */}
          <img
            src={qr}
            alt={tr("qr")}
            className="size-[76px] shrink-0 rounded-tile border border-border"
          />
          <p className="text-[13px] text-muted-foreground">{t("qrAide")}</p>
        </section>
      ) : null}

      <div className="hidden print:block">
        <Receipt
          sale={sale}
          shop={shop}
          seller={seller}
          format={printFormat}
          numero={numero}
        />
      </div>
    </div>
  );
}

function ActionPill({
  icon: Icon,
  label,
  brand = false,
  onClick,
}: {
  icon: typeof Printer;
  label: string;
  brand?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "press flex min-h-12 items-center justify-center gap-1 rounded-full border border-border bg-card px-1 text-[13px] font-semibold shadow-card",
        brand && "text-success",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{label}</span>
    </button>
  );
}
