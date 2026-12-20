"use client";

import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormError } from "@/components/shared/FormError";
import { MoreOptions } from "@/components/shared/MoreOptions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  grosAboveDetail,
  type TariffErrors,
  type TariffKey,
  type TariffValues,
} from "../lib/tariffs";

interface TariffGridProps {
  /** Préfixe des `id` : plusieurs grilles peuvent être dans la même page (la pièce, chaque carton). */
  idPrefix: string;
  /** « pièce », « Carton »… : ce que les prix désignent. */
  unitLabel: string;
  values: TariffValues;
  onChange: (patch: Partial<TariffValues>) => void;
  errors?: TariffErrors;
}

/**
 * Les prix d'une unité vendable en deux colonnes, Détail et Gros. Le minimum (ce qu'un vendeur ne
 * peut pas descendre) est toujours visible ; le prix conseillé, proposé au panier, est replié.
 * Tout est facultatif : un gros vide prend le prix détail.
 */
export function TariffGrid({
  idPrefix,
  unitLabel,
  values,
  onChange,
  errors = {},
}: TariffGridProps) {
  const t = useTranslations("produits.formulaire.tarifs");
  const tErrors = useTranslations("produits.formulaire.erreurs");

  const field = (key: TariffKey, label: string) => {
    const error = errors[key];
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-${key}`}>{label}</Label>
        <Input
          id={`${idPrefix}-${key}`}
          inputMode="numeric"
          placeholder={t("placeholder")}
          value={values[key]}
          aria-invalid={error !== undefined}
          aria-describedby={error === undefined ? undefined : `${idPrefix}-${key}-erreur`}
          onChange={(event) => onChange({ [key]: event.target.value })}
        />
        {error === undefined ? null : (
          <span id={`${idPrefix}-${key}-erreur`}>
            <FormError message={tErrors(error)} />
          </span>
        )}
      </div>
    );
  };

  const hasListed = values.prixVente.trim() !== "" || values.prixGros.trim() !== "";
  const listedError = errors.prixVente !== undefined || errors.prixGros !== undefined;

  return (
    <div
      className="flex flex-col gap-3"
      role="group"
      aria-label={t("groupe", { unite: unitLabel })}
    >
      <div>
        <p className="text-sm font-semibold">{t("titre", { unite: unitLabel })}</p>
        <p className="text-sm text-muted-foreground">{t("aide")}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {field("prixMin", t("minDetail", { unite: unitLabel }))}
        {field("prixMinGros", t("minGros", { unite: unitLabel }))}
      </div>
      <MoreOptions
        label={t("conseilles")}
        hint={t("conseillesAide")}
        defaultOpen={hasListed}
        forceOpen={listedError}
      >
        <div className="grid grid-cols-2 gap-3">
          {field("prixVente", t("conseilleDetail", { unite: unitLabel }))}
          {field("prixGros", t("conseilleGros", { unite: unitLabel }))}
        </div>
        <p className="text-sm text-muted-foreground">{t("conseilleAide")}</p>
      </MoreOptions>
      {grosAboveDetail(values) ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-card bg-warning-muted p-3 text-sm text-warning"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("grosPlusCher")}
        </p>
      ) : null}
    </div>
  );
}
