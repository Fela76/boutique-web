"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { PaymentSheet } from "@/components/shared/PaymentSheet";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isApiError } from "@/lib/api/errors";
import { formatDate, formatDateTime, formatGNF, formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePayPurchase, usePurchase } from "../api/queries";
import type { PurchaseDetail, PurchaseLine } from "../api/schemas";
import { PAYMENT_TONES, RECEPTION_TONES, supplierLabel } from "./PurchaseRow";

function Figure({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("truncate text-lg font-extrabold tabular-nums", tone)}>{value}</p>
    </div>
  );
}

/** « 10 cartons de 24 » ou « 12 kg » : ce qui a été saisi. */
function entered(line: PurchaseLine): string {
  return line.conditionnement === null
    ? `${formatQuantity(line.nbConditionnements)} ${line.unite}`
    : `${formatQuantity(line.nbConditionnements)} ${line.conditionnement} (${formatQuantity(line.quantiteBaseParCond)})`;
}

function Line({ line }: { line: PurchaseLine }) {
  const t = useTranslations("achats.detail");
  return (
    <li className="flex min-h-16 items-center gap-3 py-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{line.nom}</span>
        <span className="block truncate text-sm text-muted-foreground tabular-nums">
          {entered(line)} = {formatQuantity(line.quantite)} {line.unite} ·{" "}
          {t("parUnite", { montant: formatGNF(line.coutUnitaire) })}
        </span>
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {t("recu", {
            recu: formatQuantity(line.quantiteRecue),
            commande: formatQuantity(line.quantite),
          })}
        </span>
      </span>
      <span className="shrink-0 text-sm font-bold tabular-nums">
        {formatGNF(line.coutTotal)}
      </span>
    </li>
  );
}

/** Le message d'un paiement refusé : le reste dû exact quand le serveur le donne. */
function paymentMessage(
  failure: unknown,
  t: (key: "erreurs.depasse" | "erreurs.generale", values?: { reste: string }) => string,
): string {
  if (isApiError(failure) && failure.code === "PAYMENT_EXCEEDS_DEBT") {
    const left = failure.details?.resteDu;
    return t("erreurs.depasse", {
      reste: typeof left === "number" ? formatGNF(left) : "",
    });
  }
  return t("erreurs.generale");
}

/** Détail d'un achat : total, payé, reste dû, lignes saisies en conditionnements, paiements. */
export function PurchaseDetailScreen({ id }: { id: string }) {
  const t = useTranslations("achats.detail");
  const purchase = usePurchase(id);

  if (purchase.isPending) {
    return (
      <div
        role="status"
        aria-label={t("chargement")}
        className="h-48 animate-pulse rounded-card bg-muted"
      />
    );
  }
  if (purchase.isError) {
    const notFound = isApiError(purchase.error) && purchase.error.status === 404;
    return (
      <>
        <ScreenHeader title={t("titre")} backHref="/achats" />
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreur")}
        </p>
      </>
    );
  }
  return <Detail purchase={purchase.data} />;
}

function Detail({ purchase }: { purchase: PurchaseDetail }) {
  const t = useTranslations("achats");
  const tt = useTranslations("achats.detail");
  const tPay = useTranslations("paiement");
  const pay = usePayPurchase(purchase.id);
  const [payOpen, setPayOpen] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  return (
    <>
      <ScreenHeader
        title={purchase.numero}
        subtitle={`${formatDate(purchase.date)} · ${supplierLabel(purchase, t("fournisseurNonPrecise"))}`}
        backHref="/achats"
      />
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex flex-wrap gap-2">
            <StatusBadge tone={PAYMENT_TONES[purchase.statutPaiement]}>
              {t(`paiement.${purchase.statutPaiement}`)}
            </StatusBadge>
            <StatusBadge tone={RECEPTION_TONES[purchase.statutReception]}>
              {t(`reception.${purchase.statutReception}`)}
            </StatusBadge>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Figure label={tt("total")} value={formatGNF(purchase.totalMarchandise)} />
            <Figure label={tt("paye")} value={formatGNF(purchase.paye)} />
            <Figure
              label={tt("resteDu")}
              value={formatGNF(purchase.resteDu)}
              tone={purchase.resteDu > 0 ? "text-destructive" : "text-success"}
            />
          </div>
          {purchase.fournisseur === null && purchase.resteDu > 0 ? (
            <p className="rounded-[18px] bg-warning-muted p-3 text-sm text-warning">
              {tt("nonSuivi")}
            </p>
          ) : null}
        </Card>

        <section aria-label={tt("lignes")}>
          <h2 className="mb-2 text-sm text-muted-foreground">{tt("lignes")}</h2>
          <ul className="divide-y divide-border rounded-card border border-border bg-card px-3 shadow-card">
            {purchase.lignes.map((line) => (
              <Line key={line.id} line={line} />
            ))}
          </ul>
        </section>

        {purchase.resteDu > 0 ? (
          <Button type="button" size="lg" onClick={() => setPayOpen(true)}>
            {tPay("payer")}
          </Button>
        ) : null}

        {purchase.statutReception !== "RECU" ? (
          <Link
            href={`/achats/${purchase.id}/receptionner`}
            className="flex min-h-12 items-center justify-center rounded-full bg-primary px-4 font-semibold text-primary-foreground"
          >
            {tt("receptionner")}
          </Link>
        ) : null}

        {purchase.receptions.length > 0 ? (
          <section aria-label={tt("receptions")}>
            <h2 className="mb-2 text-sm text-muted-foreground">{tt("receptions")}</h2>
            <ul className="flex flex-col gap-3">
              {purchase.receptions.map((reception) => (
                <li
                  key={reception.id}
                  className="rounded-card border border-border bg-card p-3 shadow-card"
                >
                  <p className="flex items-baseline justify-between gap-3 font-semibold">
                    <span>{formatDate(reception.date)}</span>
                    {reception.frais > 0 ? (
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {tt("frais", { montant: formatGNF(reception.frais) })}
                      </span>
                    ) : null}
                  </p>
                  <ul className="mt-1 divide-y divide-border text-sm">
                    {reception.lignes.map((line) => (
                      <li
                        key={`${reception.id}-${line.productId}`}
                        className="flex items-baseline justify-between gap-3 py-1.5"
                      >
                        <span className="min-w-0 truncate">
                          {line.nom} · {formatQuantity(line.quantite)}
                        </span>
                        <span className="shrink-0 text-muted-foreground tabular-nums">
                          {tt("coutRevient", {
                            montant: formatGNF(line.coutRevientUnitaire),
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {purchase.paiements.length > 0 ? (
          <section aria-label={tt("paiements")}>
            <h2 className="mb-2 text-sm text-muted-foreground">{tt("paiements")}</h2>
            <ul className="divide-y divide-border rounded-card border border-border bg-card px-3 shadow-card">
              {purchase.paiements.map((payment) => (
                <li
                  key={payment.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">
                      {tt(`moyen.${payment.moyen}`)}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {formatDateTime(payment.occurredAt)}
                    </span>
                  </span>
                  <span className="font-bold tabular-nums">
                    {formatGNF(payment.montant)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {purchase.notes !== null ? (
          <p className="text-sm text-muted-foreground">{purchase.notes}</p>
        ) : null}
        <p className="text-center text-xs text-muted-foreground">
          {tt("creePar", { nom: purchase.creePar })}
        </p>
      </div>
      <PaymentSheet
        open={payOpen}
        title={tPay("titreAchat", { numero: purchase.numero })}
        resteDu={purchase.resteDu}
        pending={pay.isPending}
        error={payError}
        onClose={() => setPayOpen(false)}
        onSubmit={(montant, moyen) => {
          setPayError(null);
          pay.mutate(
            { montant, moyen },
            {
              onSuccess: () => setPayOpen(false),
              onError: (failure) => setPayError(paymentMessage(failure, tPay)),
            },
          );
        }}
      />
    </>
  );
}
