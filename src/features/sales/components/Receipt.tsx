"use client";

import QRCode from "qrcode";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { formatDateTime, formatGNF, formatQuantity } from "@/lib/format";
import type { LocalSale } from "@/lib/offline/db";
import { cn } from "@/lib/utils";
import {
  merchantNumberFor,
  provisionalRef,
  receiptHeader,
  receiptQrValue,
  DEFAULT_RECEIPT_DISPLAY,
  type ReceiptShop,
} from "../lib/receipt";
import { repaymentView } from "../lib/repayments";

export type ReceiptFormat = "ticket" | "a4";

/** Billets donnés : la part payée en espèces, plus la monnaie rendue (RG-07). */
function cashGiven(sale: Pick<LocalSale, "paiements" | "monnaieRendue">): number {
  return sale.paiements
    .filter((p) => p.moyen === "ESPECES")
    .reduce((sum, p) => sum + p.montant, sale.monnaieRendue);
}

/**
 * Le reçu : en-tête de la boutique, lignes, total, paiements, QR code de la vente.
 * Tant que le serveur n'a pas donné de numéro, c'est un reçu provisoire (valable hors ligne).
 */
export function Receipt({
  sale,
  shop,
  seller,
  format,
  numero = null,
}: {
  sale: LocalSale;
  shop: ReceiptShop | undefined;
  seller: string | null;
  format: ReceiptFormat;
  /** Le numéro définitif donné par le serveur ; absent : reçu provisoire. */
  numero?: string | null;
}) {
  const t = useTranslations("vente.recu");
  const tt = useTranslations("paiement");
  const qr = useQrImage(receiptQrValue({ id: sale.id, numero }));
  const repayment = repaymentView(sale);
  const header = receiptHeader(shop);
  const merchant = merchantNumberFor(shop, sale);
  const showQr = (shop?.affiche ?? DEFAULT_RECEIPT_DISPLAY).qr;
  return (
    <article
      id="recu"
      data-format={format}
      data-largeur={shop?.largeurMm === 58 ? "58" : "80"}
      className="mx-auto flex w-full max-w-sm flex-col gap-3 rounded-card border border-border bg-card p-5 text-sm shadow-card"
    >
      <header className="flex flex-col items-center gap-0.5 text-center">
        {header.logo !== null ? (
          // eslint-disable-next-line @next/next/no-img-element -- logo de la boutique, déjà compressé
          <img
            src={header.logo}
            alt=""
            className="mb-1 size-14 rounded-field object-cover"
          />
        ) : null}
        <p className="text-[17px] font-bold">{header.name}</p>
        {header.tagline !== null ? (
          <p className="text-xs italic text-muted-foreground">{header.tagline}</p>
        ) : null}
        {header.address !== null ? (
          <p className="text-muted-foreground">{header.address}</p>
        ) : null}
        {header.phones.map((phone) => (
          <p key={phone} className="text-muted-foreground">
            {phone}
          </p>
        ))}
        {header.legal.length > 0 ? (
          <p className="text-xs text-muted-foreground">{header.legal.join(" · ")}</p>
        ) : null}
      </header>
      <div className="flex flex-col gap-0.5 border-t border-dashed border-border-strong pt-3 text-center">
        <p className="font-mono text-sm font-semibold">
          {numero === null
            ? t("titreProvisoire", { ref: provisionalRef(sale.id) })
            : t("titre", { numero })}
        </p>
        <p className="font-mono text-sm text-muted-foreground">
          {formatDateTime(sale.occurredAt)}
        </p>
        {sale.customerNom !== null ? (
          <p className="text-xs">{t("client", { nom: sale.customerNom })}</p>
        ) : null}
      </div>

      <ul className="flex flex-col gap-2.5">
        {sale.lignes.map((line, index) => (
          <li key={index} className="flex justify-between gap-3">
            <span className="min-w-0 font-semibold">
              {line.nom} ({line.libelle})
              {line.tarif === "GROS" ? (
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  · {t("gros")}
                </span>
              ) : null}
              <span className="block text-xs font-normal tabular-nums text-muted-foreground">
                {formatQuantity(line.quantiteSaisie)} × {formatGNF(line.prixUnitaire)}
              </span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">
              {formatGNF(line.totalLigne)}
            </span>
          </li>
        ))}
      </ul>

      <dl className="flex flex-col gap-1.5 border-t border-dashed border-border-strong pt-3">
        {sale.remise > 0 ? (
          <Row label={t("remise")} value={formatGNF(sale.remise)} tone="success" />
        ) : null}
        <Row label={t("total")} value={formatGNF(sale.total)} bold big />
        {sale.paiements.map((p, index) => (
          <Row key={index} label={tt(`moyens.${p.moyen}`)} value={formatGNF(p.montant)} />
        ))}
        {sale.monnaieRendue > 0 ? (
          <>
            <Row label={t("donne")} value={formatGNF(cashGiven(sale))} />
            <Row label={t("rendu")} value={formatGNF(sale.monnaieRendue)} />
          </>
        ) : null}
        {sale.resteDu > 0 ? (
          <Row label={t("resteDu")} value={formatGNF(sale.resteDu)} bold tone="danger" />
        ) : null}
        {sale.resteDu > 0 && repayment.rembourse > 0 ? (
          <>
            <Row label={t("rembourse")} value={`−${formatGNF(repayment.rembourse)}`} />
            <Row
              label={repayment.soldee ? t("soldee") : t("resteAPayer")}
              value={formatGNF(repayment.reste)}
              bold
              tone={repayment.soldee ? "success" : "danger"}
            />
          </>
        ) : null}
      </dl>

      {merchant !== null ? (
        <p className="border-t border-dashed border-border-strong pt-3 text-center text-xs text-muted-foreground">
          {t("numeroMarchand", { numero: merchant })}
        </p>
      ) : null}
      {showQr && qr !== null ? (
        <div className="flex items-center gap-3 border-t border-dashed border-border-strong pt-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- QR généré sur l'appareil (data:), rien à optimiser */}
          <img src={qr} alt={t("qr")} className="size-[76px] shrink-0 rounded-lg" />
          <p className="text-xs text-muted-foreground">
            {t("qrLegende", { ref: numero ?? provisionalRef(sale.id) })}
          </p>
        </div>
      ) : null}
      <p className="border-t border-dashed border-border-strong pt-3 text-center text-muted-foreground">
        {shop?.messageRecu != null && shop.messageRecu !== ""
          ? shop.messageRecu
          : seller !== null
            ? t("vendeurMerci", { nom: seller })
            : t("merci")}
      </p>
    </article>
  );
}

function Row({
  label,
  value,
  bold = false,
  big = false,
  tone,
}: {
  label: string;
  value: string;
  bold?: boolean;
  big?: boolean;
  tone?: "success" | "danger";
}) {
  return (
    <div
      className={cn(
        "flex justify-between gap-3",
        bold && "font-bold",
        big && "text-xl",
        tone === "success" && "text-success",
        tone === "danger" && "text-destructive",
      )}
    >
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

/** Le QR code dessiné sur l'appareil (aucun réseau). `null` tant qu'il n'est pas prêt. */
export function useQrImage(value: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, { margin: 1, width: 256 })
      .then((data) => {
        if (!cancelled) setUrl(data);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value]);
  return url;
}
