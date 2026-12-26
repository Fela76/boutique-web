"use client";

import { Mail, MapPin, Pencil, Phone } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { ConfirmStatusModal } from "@/components/shared/ConfirmStatusModal";
import { FormError } from "@/components/shared/FormError";
import { Modal } from "@/components/shared/Modal";
import { DeleteRecord } from "@/components/shared/DeleteRecord";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { PendingMark } from "@/components/shared/PendingMark";
import { PaymentSheet } from "@/components/shared/PaymentSheet";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isApiError } from "@/lib/api/errors";
import { formatGNF, formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePaySupplier, useSupplier, useUpdateSupplier } from "../api/queries";
import type { Supplier } from "../api/schemas";
import { initials } from "./SupplierRow";
import { SupplierForm } from "./SupplierForm";
import { SupplierPurchases } from "./SupplierPurchases";

function Info({ icon: Icon, children }: { icon: typeof Phone; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-2 text-sm">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

/** Le message d'un paiement refusé : la dette exacte quand le serveur la donne. */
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
  return t("erreurs.generale");
}

/** Fiche fournisseur (FRN-02) : ses coordonnées, ce qu'on lui doit, modifier ou désactiver. */
export function SupplierDetailScreen({ id }: { id: string }) {
  const t = useTranslations("fournisseurs.fiche");
  const supplier = useSupplier(id);

  if (supplier.isPending) {
    return (
      <div
        role="status"
        aria-label={t("chargement")}
        className="h-48 animate-pulse rounded-card bg-muted"
      />
    );
  }
  if (supplier.isError) {
    const notFound = isApiError(supplier.error) && supplier.error.status === 404;
    return (
      <>
        <ScreenHeader title={t("titre")} backHref="/fournisseurs" />
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreur")}
        </p>
      </>
    );
  }
  return <Fiche supplier={supplier.data} />;
}

function Fiche({ supplier }: { supplier: Supplier }) {
  const t = useTranslations("fournisseurs.fiche");
  const update = useUpdateSupplier();
  const tPay = useTranslations("paiement");
  const pay = usePaySupplier(supplier.id);
  const [payOpen, setPayOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const tForm = useTranslations("fournisseurs.formulaire");
  const [payError, setPayError] = useState<string | null>(null);
  const [paid, setPaid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const place = [supplier.quartier, supplier.adresse]
    .filter((part) => part !== null)
    .join(" · ");

  function toggleActive(): void {
    setError(null);
    update.mutate(
      { id: supplier.id, payload: { actif: !supplier.actif } },
      { onError: () => setError(t("erreurStatut")) },
    );
  }

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        backHref="/fournisseurs"
        action={
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="press flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong bg-card"
          >
            <Pencil className="size-[18px]" aria-hidden />
            <span className="sr-only">{t("modifier")}</span>
          </button>
        }
      />
      {/* Tablette et ordinateur : coordonnées à gauche, solde à droite, puis les boutons alignés. */}
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-3.5 p-4 md:grid md:grid-cols-[1fr_minmax(260px,320px)] md:items-start md:gap-x-8 md:p-5">
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden
                className="flex size-14 shrink-0 items-center justify-center rounded-card bg-muted text-lg font-bold text-primary"
              >
                {initials(supplier.nom)}
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-bold leading-tight">{supplier.nom}</h2>
                {supplier.contact !== null ? (
                  <p className="text-sm text-muted-foreground">{supplier.contact}</p>
                ) : null}
                {supplier.actif ? null : <StatusBadge>{t("desactive")}</StatusBadge>}
              </div>
            </div>
            <ul>
              {supplier.telephone !== null ? (
                <Info icon={Phone}>
                  <a
                    href={`tel:${supplier.telephone.replace(/\s/g, "")}`}
                    className="font-semibold"
                  >
                    {formatPhone(supplier.telephone)}
                  </a>
                </Info>
              ) : null}
              {place !== "" ? <Info icon={MapPin}>{place}</Info> : null}
              {supplier.email !== null ? <Info icon={Mail}>{supplier.email}</Info> : null}
            </ul>
          </div>
          <div className="flex flex-col gap-3.5">
            <div
              className={cn(
                "rounded-card p-3.5 md:text-center",
                supplier.dette > 0 ? "bg-destructive-muted" : "bg-success-muted",
              )}
            >
              <p
                className={cn(
                  "text-sm",
                  supplier.dette > 0 ? "text-destructive" : "text-success",
                )}
              >
                {supplier.dette > 0 ? t("resteDu") : t("aJour")}
              </p>
              <p className="text-[26px] font-extrabold tabular-nums leading-tight">
                {formatGNF(supplier.dette)}
              </p>
            </div>
            {supplier.enAttente === true ? <PendingMark /> : null}
            {paid !== null ? (
              <p
                role="status"
                className="rounded-field bg-success-muted p-3 text-sm font-semibold text-success"
              >
                {paid}
              </p>
            ) : null}
          </div>
        </Card>

        <FormError message={error} />
        <div className="grid grid-cols-2 gap-2.5 md:flex md:[&>*]:flex-1">
          {supplier.dette > 0 ? (
            <Button type="button" onClick={() => setPayOpen(true)}>
              {tPay("payer")}
            </Button>
          ) : null}
          <Link
            href={`/achats/nouveau?fournisseur=${supplier.id}`}
            className={cn(
              "press flex min-h-12 items-center justify-center rounded-full border border-border-strong bg-card px-4 text-base font-semibold",
              supplier.dette > 0 ? "" : "col-span-2",
            )}
          >
            {t("nouvelAchat")}
          </Link>
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => (supplier.actif ? setConfirmOff(true) : toggleActive())}
            className={cn(
              "press flex min-h-12 items-center justify-center rounded-full border border-border bg-card px-4 text-base font-semibold shadow-card disabled:opacity-50",
              supplier.actif && "text-destructive",
            )}
          >
            {supplier.actif ? t("desactiver") : t("reactiver")}
          </button>
          <DeleteRecord
            kind="supplier"
            id={supplier.id}
            name={supplier.nom}
            backHref="/fournisseurs"
            className="press min-h-12 w-full text-destructive"
          />
        </div>
        <p className="-mt-2 text-center text-xs text-muted-foreground">
          {t("jamaisSupprime")}
        </p>
        <SupplierPurchases supplierId={supplier.id} />
      </div>
      <ConfirmStatusModal
        open={confirmOff}
        title={t("desactiverTitre", { nom: supplier.nom })}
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
        <SupplierForm supplier={supplier} onDone={() => setEditing(false)} />
      </Modal>
      <PaymentSheet
        open={payOpen}
        title={tPay("titreFournisseur", { nom: supplier.nom })}
        resteDu={supplier.dette}
        pending={pay.isPending}
        error={payError}
        onClose={() => setPayOpen(false)}
        onSubmit={(montant, moyen) => {
          setPayError(null);
          pay.mutate(
            { montant, moyen },
            {
              onSuccess: () => {
                setPayOpen(false);
                setPaid(tPay("enregistre", { achats: 0 }));
              },
              onError: (failure) => setPayError(paymentMessage(failure, tPay)),
            },
          );
        }}
      />
    </>
  );
}
