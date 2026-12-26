"use client";

import { MapPin, MessageCircle, Pencil, ShoppingBag, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ConfirmStatusModal } from "@/components/shared/ConfirmStatusModal";
import { FormError } from "@/components/shared/FormError";
import { Modal } from "@/components/shared/Modal";
import { useToast } from "@/components/shared/Toast";
import { PaymentSheet } from "@/components/shared/PaymentSheet";
import { useAcceptedPayments } from "@/lib/offline/use-shop-settings";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { PendingMark } from "@/components/shared/PendingMark";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DeleteRecord } from "@/components/shared/DeleteRecord";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isApiError } from "@/lib/api/errors";
import { formatDateTime, formatGNF, formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCustomer, usePayCustomer, useUpdateCustomer } from "../api/queries";
import type { CustomerDetail, CustomerPaymentResult } from "../api/schemas";
import { CustomerForm } from "./CustomerForm";
import { RefundReceipt } from "./RefundReceipt";
import { initials } from "./CustomerRow";

/** Lien WhatsApp vers le client : téléphone en chiffres seuls, message déjà écrit. */
function reminderLink(phone: string, text: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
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
  const accepted = useAcceptedPayments();
  const t = useTranslations("clients.fiche");
  const tPay = useTranslations("paiement");
  const update = useUpdateCustomer();
  const pay = usePayCustomer(customer.id);
  const [payOpen, setPayOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const tForm = useTranslations("clients.formulaire");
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
      {/* Tablette et ordinateur : identité à gauche, solde à droite, puis trois boutons alignés. */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col items-center gap-3.5 p-5 text-center md:grid md:grid-cols-[1fr_minmax(260px,320px)] md:items-center md:gap-x-8 md:gap-y-4 md:text-left">
            <div className="flex min-w-0 flex-col items-center gap-3.5 md:flex-row md:gap-5">
              <span
                aria-hidden
                className="flex size-[72px] shrink-0 items-center justify-center rounded-full bg-muted text-2xl font-bold text-primary"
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
                    {formatPhone(customer.telephone)}
                  </a>
                ) : null}
                {place !== "" ? (
                  <p className="flex items-center justify-center gap-1 text-sm text-muted-foreground md:justify-start">
                    <MapPin className="size-3.5" aria-hidden />
                    {place}
                  </p>
                ) : null}
                {customer.actif ? null : (
                  <p className="mt-1">
                    <StatusBadge>{t("desactive")}</StatusBadge>
                  </p>
                )}
              </div>
            </div>
            <div
              className={cn(
                "flex w-full flex-col gap-0.5 rounded-card p-3.5 md:items-center md:text-center",
                customer.dette > 0
                  ? "bg-destructive-muted text-destructive"
                  : "bg-success-muted text-success",
              )}
            >
              <p className="text-sm">
                {customer.dette > 0 ? t("resteAPayer") : t("doit")}
              </p>
              <p className="text-[30px] font-extrabold leading-tight tabular-nums">
                {customer.dette > 0 ? formatGNF(customer.dette) : t("aJour")}
              </p>
            </div>
            {customer.dette > 0 ? (
              <div
                className={cn(
                  "grid w-full gap-2.5 md:col-start-2",
                  customer.telephone !== null ? "grid-cols-2" : "grid-cols-1",
                )}
              >
                <Button
                  type="button"
                  size="lg"
                  className="w-full min-w-0 px-3"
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
                    className="press flex min-h-14 w-full min-w-0 items-center justify-center gap-2 rounded-full bg-success-muted px-3 text-base font-bold text-success"
                  >
                    <MessageCircle className="size-5" aria-hidden />
                    {t("rappel")}
                  </a>
                ) : null}
              </div>
            ) : null}
          </Card>

          <FormError message={error} />
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="press flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-card font-semibold shadow-card"
            >
              <Pencil className="size-4" aria-hidden />
              {t("modifier")}
            </button>
            <button
              type="button"
              disabled={update.isPending}
              onClick={() => (customer.actif ? setConfirmOff(true) : toggleActive())}
              className={cn(
                "press min-h-12 rounded-full border border-border bg-card font-semibold shadow-card disabled:opacity-50",
                customer.actif && "text-destructive",
              )}
            >
              {customer.actif ? t("desactiver") : t("reactiver")}
            </button>
            <DeleteRecord
              kind="customer"
              id={customer.id}
              name={customer.nom}
              backHref="/clients"
              className="press col-span-2 min-h-12 w-full text-destructive md:col-span-1"
            />
          </div>
          <p className="-mt-2 text-center text-xs text-muted-foreground">
            {t("jamaisSupprime")}
          </p>

          {customer.observations !== null ? (
            <section className="rounded-card border border-border bg-card p-3.5 shadow-card">
              <h3 className="text-xs text-muted-foreground">{t("observations")}</h3>
              <p className="mt-0.5 text-base">{customer.observations}</p>
            </section>
          ) : null}
        </div>
        <div className="flex flex-col gap-4">
          {refund !== null ? (
            <RefundReceipt result={refund} customer={customer.nom} />
          ) : null}

          <History customer={customer} />
        </div>
      </div>
      <ConfirmStatusModal
        open={confirmOff}
        title={t("desactiverTitre", { nom: customer.nom })}
        message={t("desactiverMessage")}
        confirmLabel={t("desactiverOui")}
        pending={update.isPending}
        onClose={() => setConfirmOff(false)}
        onConfirm={() => {
          setConfirmOff(false);
          toggleActive();
        }}
      />
      <Modal
        open={editing}
        title={tForm("titreModifier")}
        onClose={() => setEditing(false)}
      >
        <CustomerForm customer={customer} onDone={() => setEditing(false)} />
      </Modal>
      <PaymentSheet
        methods={accepted}
        open={payOpen}
        title={tPay("titreClient")}
        subtitle={tPay("sousTitreClient", {
          nom: customer.nom,
          montant: formatGNF(customer.dette),
        })}
        submitLabel={tPay("validerRemboursement")}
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

/** Une ligne de l'historique : une vente (ce qui est resté à payer) ou un remboursement. */
interface HistoryEntry {
  key: string;
  at: string;
  title: string;
  note: string | null;
  pending?: boolean;
  amount: string;
  tone: "sale" | "refund" | "cancelled";
}

/** « Historique » du design : ventes et remboursements mêlés, le plus récent d'abord. */
function History({ customer }: { customer: CustomerDetail }) {
  const t = useTranslations("clients.fiche");
  const tPay = useTranslations("paiement");
  const bare = (value: number): string => formatGNF(value).replace(/\s?GNF$/, "");
  const entries: HistoryEntry[] = [
    ...customer.ventesRecentes.map((sale): HistoryEntry => ({
      key: `s-${sale.id}`,
      at: sale.occurredAt,
      title: t("vente", { numero: sale.numero }),
      note: sale.statut === "ANNULEE" ? t("annulee") : null,
      amount: sale.resteDu > 0 ? `+${bare(sale.resteDu)}` : bare(sale.total),
      tone: sale.statut === "ANNULEE" ? "cancelled" : "sale",
    })),
    ...customer.paiements.map((payment): HistoryEntry => ({
      key: `p-${payment.id}`,
      at: payment.occurredAt,
      title: t("remboursement", { moyen: tPay(`moyens.${payment.moyen}`) }),
      note: null,
      pending: payment.enAttente === true,
      amount: `−${bare(payment.montant)}`,
      tone: "refund",
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <section aria-labelledby="historique-titre" className="flex flex-col gap-2">
      <h3 id="historique-titre" className="px-1 text-base font-bold">
        {t("historique")}
      </h3>
      {entries.length === 0 ? (
        <p className="px-1 text-sm text-muted-foreground">{t("aucuneVente")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-card px-3.5 shadow-card">
          {entries.map((entry) => (
            <li key={entry.key} className="flex min-h-16 items-center gap-3 py-3">
              <span
                aria-hidden
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-tile",
                  entry.tone === "refund"
                    ? "bg-success-muted text-success"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {entry.tone === "refund" ? (
                  <Wallet className="size-5" />
                ) : (
                  <ShoppingBag className="size-5" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{entry.title}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {[formatDateTime(entry.at), entry.note]
                    .filter((part): part is string => part !== null)
                    .join(" · ")}
                </span>
                {entry.pending === true ? <PendingMark /> : null}
              </span>
              <span
                className={cn(
                  "shrink-0 font-bold tabular-nums",
                  entry.tone === "refund" && "text-success",
                  entry.tone === "cancelled" && "text-muted-foreground line-through",
                )}
              >
                {entry.amount}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
