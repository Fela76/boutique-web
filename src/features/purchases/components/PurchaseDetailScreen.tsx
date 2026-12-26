"use client";

import { supplierHref } from "@/lib/routes";
import { validationSummary } from "@/lib/validation";
import { Pencil, Truck, Wallet } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { PaymentSheet } from "@/components/shared/PaymentSheet";
import { PendingMark } from "@/components/shared/PendingMark";
import { purchaseEditHref, receptionHref } from "@/lib/routes";
import { DeleteRecord } from "@/components/shared/DeleteRecord";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { isApiError } from "@/lib/api/errors";
import { formatDate, formatGNF, formatQuantity } from "@/lib/format";
import { inSentence, plural } from "@/lib/text/plural";
import { usePayPurchase, usePurchase } from "../api/queries";
import type { PurchaseDetail, PurchaseLine } from "../api/schemas";
import { RECEPTION_TONES, supplierLabel } from "./PurchaseRow";

/** « 8 casiers × 93 600 · 1 casier = 24 pcs » : ce qui a été saisi, et ce que ça fait en unités. */
function entered(line: PurchaseLine, unitPrice: string): string {
  const named = (count: number, name: string): string =>
    `${formatQuantity(count)} ${count > 1 ? plural(inSentence(name)) : inSentence(name)}`;
  if (line.conditionnement === null) {
    return `${named(line.nbConditionnements, line.unite)} × ${unitPrice}`;
  }
  return `${named(line.nbConditionnements, line.conditionnement)} × ${unitPrice} · 1 ${inSentence(line.conditionnement)} = ${named(line.quantiteBaseParCond, line.unite)}`;
}

function Line({ line }: { line: PurchaseLine }) {
  const t = useTranslations("achats.detail");
  const perPack = line.quantiteBaseParCond > 0 ? line.quantiteBaseParCond : 1;
  const received = line.quantiteRecue / perPack;
  const missing = line.nbConditionnements - received;
  const unitPrice =
    line.nbConditionnements > 0
      ? formatGNF(Math.round(line.coutTotal / line.nbConditionnements))
      : formatGNF(0);
  return (
    <li className="flex flex-col gap-1 rounded-card border border-border bg-card p-3.5 shadow-card">
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-base font-bold">{line.nom}</span>
        <span className="shrink-0 text-base font-bold tabular-nums">
          {formatGNF(line.coutTotal)}
        </span>
      </span>
      <span className="text-sm text-muted-foreground tabular-nums">
        {entered(line, unitPrice)}
      </span>
      <span className="mt-0.5 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold tabular-nums">
          {t("recu", {
            recu: formatQuantity(received),
            commande: formatQuantity(line.nbConditionnements),
          })}
        </span>
        {missing > 0 ? (
          <StatusBadge tone="warning">
            {t("enAttente", { count: formatQuantity(missing) })}
          </StatusBadge>
        ) : null}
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
    // Refus venu de la synchronisation : le serveur donne le montant dans sa phrase.
    if (typeof left !== "number") return failure.message;
    return t("erreurs.depasse", { reste: formatGNF(left) });
  }
  return validationSummary(failure) ?? t("erreurs.generale");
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
  const editable = purchase.receptions.length === 0 && purchase.enAttente !== true;
  return (
    <>
      <ScreenHeader
        title={purchase.numero === "" ? tt("nouvelAchat") : purchase.numero}
        subtitle={`${formatDate(purchase.date)} · ${supplierLabel(purchase, t("fournisseurNonPrecise"))}`}
        backHref="/achats"
        action={
          editable ? (
            <Link
              href={purchaseEditHref(purchase.id)}
              className="press flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
            >
              <Pencil className="size-5" aria-hidden />
              <span className="sr-only">{tt("modifier")}</span>
            </Link>
          ) : undefined
        }
      />
      {/* Tablette et ordinateur : le résumé et les actions à gauche, le détail à droite. */}
      <div className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(300px,380px)_1fr] md:items-start md:gap-6">
        <div className="flex flex-col gap-4">
          {purchase.enAttente === true ? <PendingMark /> : null}
          <section className="hero-surface rounded-card p-4 shadow-card">
            <div className="relative flex flex-col gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm">{tt("totalAchat")}</p>
                <StatusBadge tone={RECEPTION_TONES[purchase.statutReception]}>
                  {t(`reception.${purchase.statutReception}`)}
                </StatusBadge>
              </div>
              <p className="text-[32px] font-extrabold leading-none tabular-nums text-white">
                {formatGNF(purchase.totalMarchandise)}
              </p>
              <div className="grid grid-cols-2 gap-3 border-t border-white/20 pt-2.5">
                <div className="min-w-0">
                  <p className="text-xs">{tt("paye")}</p>
                  <p className="truncate text-base font-bold tabular-nums text-white">
                    {formatGNF(purchase.paye)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs">{tt("resteDu")}</p>
                  <p className="truncate text-base font-bold tabular-nums text-white">
                    {formatGNF(purchase.resteDu)}
                  </p>
                </div>
              </div>
            </div>
          </section>
          {purchase.fournisseur === null && purchase.resteDu > 0 ? (
            <p className="rounded-field bg-warning-muted p-3 text-sm text-warning">
              {tt("nonSuivi")}
            </p>
          ) : null}

          <div className="flex gap-2.5">
            {purchase.statutReception !== "RECU" ? (
              <Link
                href={receptionHref(purchase.id)}
                className="press flex min-h-12 flex-1 items-center justify-center rounded-full bg-primary px-4 text-base font-bold text-primary-foreground"
              >
                {tt("receptionner")}
              </Link>
            ) : null}
            {purchase.resteDu > 0 ? (
              <button
                type="button"
                onClick={() => setPayOpen(true)}
                className="press flex min-h-12 flex-1 items-center justify-center rounded-full border border-border-strong bg-card px-4 text-base font-bold"
              >
                {tPay("payer")}
              </button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <section aria-label={tt("lignes")} className="flex flex-col gap-2.5">
            <h2 className="px-1 text-base font-bold">{tt("lignes")}</h2>
            <ul className="flex flex-col gap-2.5">
              {purchase.lignes.map((line) => (
                <Line key={line.id} line={line} />
              ))}
            </ul>
          </section>

          {purchase.receptions.length > 0 ? (
            <section aria-label={tt("receptions")}>
              <h2 className="mb-2 px-1 text-base font-bold">{tt("receptions")}</h2>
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
            <section aria-label={tt("paiements")} className="flex flex-col gap-2">
              <h2 className="px-1 text-base font-bold">{tt("paiements")}</h2>
              <ul className="divide-y divide-border rounded-card border border-border bg-card px-3.5 shadow-card">
                {purchase.paiements.map((payment) => (
                  <li key={payment.id} className="flex items-center gap-3 py-3">
                    <span
                      aria-hidden
                      className="flex size-10 shrink-0 items-center justify-center rounded-tile bg-success-muted text-success"
                    >
                      <Wallet className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold tabular-nums">
                        {formatGNF(payment.montant)}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {formatDate(payment.occurredAt)} · {tt(`moyen.${payment.moyen}`)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {purchase.fournisseur !== null ? (
            <Link
              href={supplierHref(purchase.fournisseur.id)}
              className="press flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-card text-base font-semibold shadow-card"
            >
              <Truck className="size-[18px]" aria-hidden />
              {tt("voirFournisseur")}
            </Link>
          ) : null}

          {purchase.notes !== null ? (
            <p className="text-sm text-muted-foreground">{purchase.notes}</p>
          ) : null}
          {purchase.receptions.length === 0 && purchase.paiements.length === 0 ? (
            <DeleteRecord
              kind="purchase"
              id={purchase.id}
              name={purchase.numero}
              backHref="/achats"
            />
          ) : null}
          <p className="text-center text-xs text-muted-foreground">
            {tt("creePar", { nom: purchase.creePar })}
          </p>
        </div>
      </div>
      <PaymentSheet
        open={payOpen}
        title={tPay("titreAchat", {
          nom: purchase.fournisseur?.nom ?? purchase.fournisseurLibre ?? purchase.numero,
        })}
        subtitle={tPay("sousTitreAchat", {
          numero: purchase.numero,
          montant: formatGNF(purchase.resteDu),
        })}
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
