"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { FormFooter } from "@/components/shared/FormFooter";
import { FormSection } from "@/components/shared/FormSection";
import { Button } from "@/components/ui/button";
import { formatQuantity } from "@/lib/format";
import { productHref } from "@/lib/routes";
import { pluralize } from "../lib/stock-display";

/** Un produit ajouté pendant cette séance, pour le résumé. */
export interface AddedProduct {
  productId: string;
  nom: string;
  quantite: number;
  unite: string;
  enAttente: boolean;
}

/** « C'est fait » : un produit ajouté, ou le résumé d'une série (« mise en rayon »). */
export function QuickAddDone({
  added,
  canSell,
  onAnother,
}: {
  added: readonly AddedProduct[];
  canSell: boolean;
  onAnother: () => void;
}) {
  const t = useTranslations("produits.ajoutProduit.fait");
  const [only] = added;
  const single = added.length === 1 ? only : undefined;
  const waiting = added.some((item) => item.enAttente);

  return (
    <>
      <FormSection>
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-success-muted text-success">
            <Check className="size-6" aria-hidden />
          </span>
          <h2 className="text-lg font-bold">
            {single === undefined
              ? t("titreSerie", { count: added.length })
              : t("titre", { nom: single.nom })}
          </h2>
        </div>
        <ul className="flex flex-col divide-y divide-border">
          {added.map((item) => (
            <li
              key={item.productId}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <Link
                href={productHref(item.productId)}
                className="min-w-0 truncate font-medium"
              >
                {item.nom}
              </Link>
              <span className="shrink-0 text-sm text-muted-foreground">
                {t("enStock", {
                  quantite: formatQuantity(item.quantite),
                  unite: pluralize(item.unite, item.quantite),
                })}
              </span>
            </li>
          ))}
        </ul>
        {waiting ? (
          <p className="text-sm text-muted-foreground">{t("enAttente")}</p>
        ) : null}
      </FormSection>
      <FormFooter>
        <div className="flex flex-col gap-2">
          {single !== undefined && canSell ? (
            <Link
              href={`/vente?ajouter=${encodeURIComponent(single.productId)}`}
              className="press inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-5 text-base font-bold text-primary-foreground hover:bg-primary-hover"
            >
              {t("vendre")}
            </Link>
          ) : null}
          <Button variant="outline" className="w-full" onClick={onAnother}>
            {t("autre")}
          </Button>
        </div>
      </FormFooter>
    </>
  );
}
