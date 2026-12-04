"use client";

import { Mail, MapPin, Pencil, Phone, User } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { FormError } from "@/components/shared/FormError";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { PaymentSheet } from "@/components/shared/PaymentSheet";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isApiError } from "@/lib/api/errors";
import { formatGNF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePaySupplier, useSupplier, useUpdateSupplier } from "../api/queries";
import type { Supplier } from "../api/schemas";
import { initials } from "./SupplierRow";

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
    return t("erreurs.depasse", {
      reste: typeof left === "number" ? formatGNF(left) : "",
    });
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
          <Link
            href={`/fournisseurs/${supplier.id}/modifier`}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Pencil className="size-5" aria-hidden />
            <span className="sr-only">{t("modifier")}</span>
          </Link>
        }
      />
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex items-center gap-4">
            <span
              aria-hidden
              className="flex size-16 shrink-0 items-center justify-center rounded-card bg-muted text-xl font-bold text-primary"
            >
              {initials(supplier.nom)}
            </span>
            <div className="min-w-0">
              <h2 className="text-xl font-bold leading-tight">{supplier.nom}</h2>
              {supplier.actif ? null : <StatusBadge>{t("desactive")}</StatusBadge>}
            </div>
          </div>
          <ul className="divide-y divide-border">
            {supplier.contact !== null ? (
              <Info icon={User}>{supplier.contact}</Info>
            ) : null}
            {supplier.telephone !== null ? (
              <Info icon={Phone}>
                <a
                  href={`tel:${supplier.telephone.replace(/\s/g, "")}`}
                  className="font-semibold"
                >
                  {supplier.telephone}
                </a>
              </Info>
            ) : null}
            {place !== "" ? <Info icon={MapPin}>{place}</Info> : null}
            {supplier.email !== null ? <Info icon={Mail}>{supplier.email}</Info> : null}
          </ul>
        </Card>

        <Card className="flex flex-col gap-1 p-5">
          <p className="text-sm text-muted-foreground">{t("resteDu")}</p>
          <p
            className={cn(
              "text-3xl font-extrabold tabular-nums",
              supplier.dette > 0 ? "text-destructive" : "text-success",
            )}
          >
            {supplier.dette > 0 ? formatGNF(supplier.dette) : t("aJour")}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("achats", { count: supplier.achats })}
          </p>
        </Card>

        {paid !== null ? (
          <p
            role="status"
            className="rounded-[18px] bg-success-muted p-3 text-sm font-semibold text-success"
          >
            {paid}
          </p>
        ) : null}
        {supplier.dette > 0 ? (
          <Button type="button" size="lg" onClick={() => setPayOpen(true)}>
            {tPay("payer")}
          </Button>
        ) : null}

        <FormError message={error} />
        <Button
          type="button"
          variant="outline"
          disabled={update.isPending}
          onClick={toggleActive}
        >
          {supplier.actif ? t("desactiver") : t("reactiver")}
        </Button>
        <p className="text-center text-xs text-muted-foreground">{t("jamaisSupprime")}</p>
      </div>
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
              onSuccess: (result) => {
                setPayOpen(false);
                setPaid(
                  tPay("enregistre", {
                    achats: result.repartition.filter(
                      (share) => share.purchaseId !== null,
                    ).length,
                  }),
                );
              },
              onError: (failure) => setPayError(paymentMessage(failure, tPay)),
            },
          );
        }}
      />
    </>
  );
}
