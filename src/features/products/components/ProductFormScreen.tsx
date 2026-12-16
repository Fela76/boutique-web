"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { isApiError } from "@/lib/api/errors";
import { usePackagings, useProduct } from "../api/queries";
import { ProductForm } from "./ProductForm";
import { productHref } from "@/lib/routes";

/** Écran « Nouveau produit » (sans `id`) ou « Modifier le produit » (avec `id`). */
export function ProductFormScreen({ id }: { id?: string }) {
  const t = useTranslations("produits");
  const searchParams = useSearchParams();
  const product = useProduct(id);
  const packagings = usePackagings(id);

  const notice =
    searchParams.get("conditionnements") === "erreur"
      ? t("formulaire.erreurs.conditionnementsApresCreation")
      : searchParams.get("codeInterne") === "erreur"
        ? t("formulaire.erreurs.codeInterne")
        : null;
  const backHref = id === undefined ? "/produits" : productHref(id);
  const header = (
    <ScreenHeader
      title={
        id === undefined ? t("formulaire.titreNouveau") : t("formulaire.titreModifier")
      }
      closeHref={backHref}
    />
  );

  if (id === undefined) {
    return (
      <>
        {header}
        <ProductForm initialCode={searchParams.get("codeBarres") ?? ""} />
      </>
    );
  }
  if (product.isError) {
    const notFound = isApiError(product.error) && product.error.status === 404;
    return (
      <>
        {header}
        <p role="alert" className="text-destructive">
          {notFound ? t("fiche.introuvable") : t("fiche.erreur")}
        </p>
      </>
    );
  }
  if (product.isPending || packagings.isPending) {
    return (
      <>
        {header}
        <div
          role="status"
          aria-label={t("fiche.chargement")}
          className="h-48 animate-pulse rounded-card bg-muted"
        />
      </>
    );
  }
  return (
    <>
      {header}
      {/* La clé repart d'un formulaire neuf quand le produit enregistré change. */}
      <ProductForm
        key={`${product.data.id}-${product.dataUpdatedAt}`}
        product={product.data}
        packagings={packagings.data ?? []}
        notice={notice}
      />
    </>
  );
}
