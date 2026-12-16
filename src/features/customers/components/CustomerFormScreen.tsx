"use client";

import { customerHref } from "@/lib/routes";
import { useTranslations } from "next-intl";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { isApiError } from "@/lib/api/errors";
import { useCustomer } from "../api/queries";
import { CustomerForm } from "./CustomerForm";

/** Écran « Nouveau client » (sans `id`) ou « Modifier le client » (avec `id`). */
export function CustomerFormScreen({ id }: { id?: string }) {
  const t = useTranslations("clients.formulaire");
  const customer = useCustomer(id);
  const header = (
    <ScreenHeader
      title={id === undefined ? t("titreNouveau") : t("titreModifier")}
      closeHref={id === undefined ? "/clients" : customerHref(id)}
    />
  );

  if (id === undefined) {
    return (
      <>
        {header}
        <CustomerForm />
      </>
    );
  }
  if (customer.isError) {
    const notFound = isApiError(customer.error) && customer.error.status === 404;
    return (
      <>
        {header}
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreurChargement")}
        </p>
      </>
    );
  }
  if (customer.isPending) {
    return (
      <>
        {header}
        <div
          role="status"
          aria-label={t("chargement")}
          className="h-48 animate-pulse rounded-card bg-muted"
        />
      </>
    );
  }
  return (
    <>
      {header}
      <CustomerForm customer={customer.data} />
    </>
  );
}
