"use client";

import { Barcode, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FormError } from "@/components/shared/FormError";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useGenerateInternalCode } from "../api/queries";
import type { Packaging, Product } from "../api/schemas";
import { LabelsSheet } from "./LabelsSheet";

/**
 * Actions de la fiche autour du code-barres (admin) : sans code, en générer un
 * (PRD-03) ; avec un code, imprimer des étiquettes (PRD-04).
 */
export function ProductCodeActions({
  product,
  packagings,
}: {
  product: Product;
  packagings: readonly Packaging[];
}) {
  const t = useTranslations("produits.fiche");
  const generate = useGenerateInternalCode();
  const [labelsOpen, setLabelsOpen] = useState(false);

  if (product.codeBarres === null) {
    return (
      <Card className="col-span-2 flex flex-col gap-3 p-5">
        <p className="text-sm text-muted-foreground">{t("sansCode")}</p>
        <Button
          type="button"
          variant="outline"
          disabled={generate.isPending}
          onClick={() => generate.mutate(product.id)}
        >
          <Barcode className="size-4" aria-hidden />
          {generate.isPending ? t("generationEnCours") : t("genererCode")}
        </Button>
        <FormError message={generate.isError ? t("erreurCode") : null} />
      </Card>
    );
  }
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setLabelsOpen(true)}>
        <Printer className="size-4" aria-hidden />
        {t("etiquette")}
      </Button>
      <LabelsSheet
        open={labelsOpen}
        product={product}
        packagings={packagings}
        onClose={() => setLabelsOpen(false)}
      />
    </>
  );
}
