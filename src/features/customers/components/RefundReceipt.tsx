"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatGNF } from "@/lib/format";
import type { CustomerPaymentResult } from "../api/schemas";

/**
 * Reçu de remboursement (CLI-03) : ce qui a été payé, avec quoi, et ce qu'il reste à devoir.
 * Imprimable : seul le bloc `#recu` sort (voir `globals.css`).
 */
export function RefundReceipt({
  result,
  customer,
}: {
  result: CustomerPaymentResult;
  customer: string;
}) {
  const t = useTranslations("clients.recu");
  const tPay = useTranslations("paiement");
  const { paiement, client } = result;
  return (
    <div className="flex flex-col gap-3">
      <article
        id="recu"
        data-format="ticket"
        role="status"
        className="rounded-field border bg-card p-4 text-sm"
      >
        <p className="text-center text-base font-bold">{t("titre")}</p>
        <p className="text-center text-xs text-muted-foreground">
          {formatDateTime(paiement.occurredAt)}
        </p>
        <dl className="mt-3 flex flex-col gap-0.5">
          <Row label={t("client")} value={customer} />
          <Row
            label={tPay(`moyens.${paiement.moyen}`)}
            value={formatGNF(paiement.montant)}
            bold
          />
          <Row
            label={t("resteDu")}
            value={client.dette > 0 ? formatGNF(client.dette) : t("solde")}
          />
        </dl>
      </article>
      <Button
        type="button"
        variant="outline"
        className="h-11 gap-2"
        onClick={() => window.print()}
      >
        <Printer className="size-4" aria-hidden />
        {t("imprimer")}
      </Button>
    </div>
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
    <div className={`flex justify-between gap-3 ${bold ? "font-bold" : ""}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
