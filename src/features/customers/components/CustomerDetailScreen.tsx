"use client";

import { MapPin, MessageCircle, Pencil, Phone, StickyNote } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { FormError } from "@/components/shared/FormError";
import { useToast } from "@/components/shared/Toast";
import { PaymentSheet } from "@/components/shared/PaymentSheet";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isApiError } from "@/lib/api/errors";
import { formatDateTime, formatGNF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCustomer, usePayCustomer, useUpdateCustomer } from "../api/queries";
import type { CustomerDetail, CustomerPaymentResult } from "../api/schemas";
import { RefundReceipt } from "./RefundReceipt";
import { initials } from "./CustomerRow";

/** Lien WhatsApp vers le client : téléphone en chiffres seuls, message déjà écrit. */
function reminderLink(phone: string, text: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

function Info({ icon: Icon, children }: { icon: typeof Phone; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-2 text-sm">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

/** Le message d'un remboursement refusé : la dette exacte quand le serveur la donne (RG-19). */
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

/** Fiche client (CLI-04) : coordonnées, dette, ventes, remboursements ; rembourser, modifier ou désactiver. */
export function CustomerDetailScreen({ id }: { id: string }) {
  const t = useTranslations("clients.fiche");
  const customer = useCustomer(id);

  if (customer.isPending) {
    return (
      <div
        role="status"
        aria-label={t("chargement")}
        className="h-48 animate-pulse rounded-card bg-muted"
      />
    );
  }
  if (customer.isError) {
    const notFound = isApiError(customer.error) && customer.error.status === 404;
    return (
      <>
        <ScreenHeader title={t("titre")} backHref="/clients" />
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreur")}
        </p>
      </>
    );
  }
  return <Fiche customer={customer.data} />;
}

function Fiche({ customer }: { customer: CustomerDetail }) {
  const t = useTranslations("clients.fiche");
  const tPay = useTranslations("paiement");
  const update = useUpdateCustomer();
  const pay = usePayCustomer(customer.id);
  const [payOpen, setPayOpen] = useState(false);
  const toast = useToast();
  const [payError, setPayError] = useState<string | null>(null);
  const [refund, setRefund] = useState<CustomerPaymentResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Un seul identifiant par tentative : renvoyer la même demande ne rembourse pas deux fois.
  const [attemptId, setAttemptId] = useState(() => crypto.randomUUID());
  const place = [customer.quartier, customer.adresse]
    .filter((part) => part !== null)
    .join(" · ");

  function toggleActive(): void {
    setError(null);
    update.mutate(
      { id: customer.id, payload: { actif: !customer.actif } },
      { onError: () => setError(t("erreurStatut")) },
    );
  }

  return (
    <>
      <ScreenHeader title={t("titre")} backHref="/clients" />
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col items-center gap-4 p-5 text-center">
          <span
            aria-hidden
            className="flex size-[72px] items-center justify-center rounded-full bg-muted text-2xl font-bold text-primary"
          >
            {initials(customer.nom)}
          </span>
          <div className="min-w-0">
            <h2 className="text-[22px] font-bold leading-tight">{customer.nom}</h2>
            {customer.telephone !== null ? (
              <a
                href={`tel:${customer.telephone.replace(/\s/g, "")}`}
                className="text-muted-foreground"
              >
                {customer.telephone}
              </a>
            ) : null}
            {customer.actif ? null : (
              <p className="mt-1">
                <StatusBadge>{t("desactive")}</StatusBadge>
              </p>
            )}
          </div>
          <div
            className={cn(
              "flex w-full flex-col gap-1 rounded-[18px] p-4",
              customer.dette > 0
                ? "bg-destructive-muted text-destructive"
                : "bg-success-muted text-success",
            )}
          >
            <p className="text-sm">{customer.dette > 0 ? t("resteAPayer") : t("doit")}</p>
            <p className="text-[28px] font-extrabold tabular-nums">
              {customer.dette > 0 ? formatGNF(customer.dette) : t("aJour")}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("ventes", { count: customer.ventes })}
            </p>
          </div>
          {customer.dette > 0 ? (
            <div className="flex w-full gap-2.5">
              <Button
                type="button"
                size="lg"
                className="flex-1"
                onClick={() => setPayOpen(true)}
              >
                {t("rembourser")}
              </Button>
              {customer.telephone !== null ? (
                <a
                  href={reminderLink(
                    customer.telephone,
                    t("rappelTexte", {
                      nom: customer.nom,
                      montant: formatGNF(customer.dette),
                    }),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="press flex min-h-14 items-center justify-center gap-2 rounded-full bg-success-muted px-5 text-lg font-bold text-success"
                >
                  <MessageCircle className="size-5" aria-hidden />
                  {t("rappel")}
                </a>
              ) : null}
            </div>
          ) : null}
          {place !== "" || customer.observations !== null ? (
            <ul className="w-full divide-y divide-border text-left">
              {place !== "" ? <Info icon={MapPin}>{place}</Info> : null}
              {customer.observations !== null ? (
                <Info icon={StickyNote}>{customer.observations}</Info>
              ) : null}
            </ul>
          ) : null}
        </Card>

        {refund !== null ? (
          <RefundReceipt result={refund} customer={customer.nom} />
        ) : null}

        <History customer={customer} />

        <FormError message={error} />
        <div className="flex gap-2.5">
          <Link
            href={`/clients/${customer.id}/modifier`}
            className="press flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border border-border-strong bg-card font-bold"
          >
            <Pencil className="size-4" aria-hidden />
            {t("modifier")}
          </Link>
          <Button
            type="button"
            variant="outline"
            className={cn("flex-1", customer.actif && "text-destructive")}
            disabled={update.isPending}
            onClick={toggleActive}
          >
            {customer.actif ? t("desactiver") : t("reactiver")}
          </Button>
        </div>
        <p className="text-center text-xs text-muted-foreground">{t("jamaisSupprime")}</p>
      </div>
      <PaymentSheet
        open={payOpen}
        title={tPay("titreClient", { nom: customer.nom })}
        resteDu={customer.dette}
        pending={pay.isPending}
        error={payError}
        onClose={() => setPayOpen(false)}
        onSubmit={(montant, moyen) => {
          setPayError(null);
          pay.mutate(
            { id: attemptId, montant, moyen },
            {
              onSuccess: (result) => {
                setPayOpen(false);
                toast.show(t("rembourse"));
                setRefund(result);
                setAttemptId(crypto.randomUUID());
              },
              onError: (failure) => setPayError(paymentMessage(failure, tPay)),
            },
          );
        }}
      />
    </>
  );
}

function History({ customer }: { customer: CustomerDetail }) {
  const t = useTranslations("clients.fiche");
  const tPay = useTranslations("paiement");
  return (
    <>
      <section aria-labelledby="ventes-titre" className="flex flex-col gap-2">
        <h3 id="ventes-titre" className="font-semibold">
          {t("ventesRecentes")}
        </h3>
        {customer.ventesRecentes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("aucuneVente")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {customer.ventesRecentes.map((sale) => (
              <li
                key={sale.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span>
                  <span className="block font-semibold">{sale.numero}</span>
                  <span className="text-muted-foreground">
                    {formatDateTime(sale.occurredAt)}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <span className="tabular-nums">{formatGNF(sale.total)}</span>
                  {sale.statut === "ANNULEE" ? (
                    <StatusBadge>{t("annulee")}</StatusBadge>
                  ) : sale.resteDu > 0 ? (
                    <span className="text-xs text-destructive tabular-nums">
                      {t("resteSurVente", { montant: formatGNF(sale.resteDu) })}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {customer.paiements.length > 0 ? (
        <section aria-labelledby="remb-titre" className="flex flex-col gap-2">
          <h3 id="remb-titre" className="font-semibold">
            {t("remboursements")}
          </h3>
          <ul className="divide-y divide-border">
            {customer.paiements.map((payment) => (
              <li
                key={payment.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span>
                  <span className="block font-semibold">
                    {tPay(`moyens.${payment.moyen}`)}
                  </span>
                  <span className="text-muted-foreground">
                    {formatDateTime(payment.occurredAt)}
                  </span>
                </span>
                <span className="tabular-nums">{formatGNF(payment.montant)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
