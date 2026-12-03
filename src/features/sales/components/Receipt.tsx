"use client";

import QRCode from "qrcode";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { formatDateTime, formatGNF, formatQuantity } from "@/lib/format";
import type { LocalSale } from "@/lib/offline/db";
import { provisionalRef, receiptQrValue, type ReceiptShop } from "../lib/receipt";

export type ReceiptFormat = "ticket" | "a4";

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
  return (
    <article
      id="recu"
      data-format={format}
      className="mx-auto w-full max-w-sm rounded-xl border bg-card p-4 text-sm"
    >
      <header className="text-center">
        <p className="text-base font-bold">{shop?.nom ?? "Boutik"}</p>
        {shop?.adresse != null ? <p>{shop.adresse}</p> : null}
        {shop?.telephone != null ? <p>{shop.telephone}</p> : null}
      </header>
      <p className="mt-3 text-center font-semibold">
        {numero === null
          ? t("titreProvisoire", { ref: provisionalRef(sale.id) })
          : t("titre", { numero })}
      </p>
      <p className="text-center text-xs text-muted-foreground">
        {formatDateTime(sale.occurredAt)}
        {seller !== null ? ` · ${seller}` : ""}
      </p>
      {sale.customerNom !== null ? (
        <p className="text-center text-xs">{t("client", { nom: sale.customerNom })}</p>
      ) : null}

      <ul className="mt-3 flex flex-col gap-1 border-y py-2">
        {sale.lignes.map((line, index) => (
          <li key={index} className="flex justify-between gap-2">
            <span>
              {line.nom} ({line.libelle})
              <span className="block text-xs text-muted-foreground">
                {formatQuantity(line.quantiteSaisie)} × {formatGNF(line.prixUnitaire)}
              </span>
            </span>
            <span className="shrink-0">{formatGNF(line.totalLigne)}</span>
          </li>
        ))}
      </ul>

      <dl className="mt-2 flex flex-col gap-0.5">
        {sale.remise > 0 ? (
          <Row label={t("remise")} value={formatGNF(sale.remise)} />
        ) : null}
        <Row label={t("total")} value={formatGNF(sale.total)} bold />
        {sale.paiements.map((p, index) => (
          <Row key={index} label={tt(`moyens.${p.moyen}`)} value={formatGNF(p.montant)} />
        ))}
        {sale.monnaieRendue > 0 ? (
          <Row label={t("monnaie")} value={formatGNF(sale.monnaieRendue)} />
        ) : null}
        {sale.resteDu > 0 ? (
          <Row label={t("resteDu")} value={formatGNF(sale.resteDu)} bold />
        ) : null}
      </dl>

      {qr !== null ? (
        // eslint-disable-next-line @next/next/no-img-element -- QR généré sur l'appareil (data:), rien à optimiser
        <img src={qr} alt={t("qr")} className="mx-auto mt-3 size-32" />
      ) : null}
      <p className="mt-2 text-center text-xs">{t("merci")}</p>
    </article>
  );
}

function Row({
  label,
  value,
  bold = false,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div className={`flex justify-between ${bold ? "font-bold" : ""}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Le QR code dessiné sur l'appareil (aucun réseau). `null` tant qu'il n'est pas prêt. */
function useQrImage(value: string): string | null {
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
