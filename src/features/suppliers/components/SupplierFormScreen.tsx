"use client";

import { supplierHref } from "@/lib/routes";
import { useTranslations } from "next-intl";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { isApiError } from "@/lib/api/errors";
import { useSupplier } from "../api/queries";
import { SupplierForm } from "./SupplierForm";

/** Écran « Nouveau fournisseur » (sans `id`) ou « Modifier le fournisseur » (avec `id`). */
export function SupplierFormScreen({ id }: { id?: string }) {
  const t = useTranslations("fournisseurs.formulaire");
  const supplier = useSupplier(id);
  const header = (
    <ScreenHeader
      title={id === undefined ? t("titreNouveau") : t("titreModifier")}
      closeHref={id === undefined ? "/fournisseurs" : supplierHref(id)}
    />
  );

  if (id === undefined) {
    return (
      <>
        {header}
        <SupplierForm />
      </>
    );
  }
  if (supplier.isError) {
    const notFound = isApiError(supplier.error) && supplier.error.status === 404;
    return (
      <>
        {header}
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreurChargement")}
        </p>
      </>
    );
  }
  if (supplier.isPending) {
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
      <SupplierForm supplier={supplier.data} />
    </>
  );
}
