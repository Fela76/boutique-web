"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { Input } from "@/components/ui/input";
import { inSentence } from "@/lib/text/plural";
import type { PurchaseBasis } from "../lib/form-model";
import { FormField } from "./FormField";

/**
 * Le prix d'achat, au choix pour une unité ou pour un carton : il est ramené à
 * l'unité à l'envoi. Il sert de coût tant que rien n'a été acheté dans l'application.
 */
export function PurchasePriceField({
  unitName,
  bases,
  basis,
  onBasisChange,
  error,
  input,
}: {
  unitName: string;
  /** Les cartons, sacs… saisis et complets. */
  bases: readonly PurchaseBasis[];
  /** `""` : l'unité. */
  basis: string;
  onBasisChange: (key: string) => void;
  error: string | null;
  input: ComponentProps<typeof Input>;
}) {
  const t = useTranslations("produits.formulaire");
  const unit = inSentence(unitName) || t("uniteParDefaut");
  const chosen = bases.find((candidate) => candidate.key === basis);
  const name = chosen === undefined ? unit : inSentence(chosen.nom);

  return (
    <div className="flex flex-col gap-3">
      {bases.length > 0 ? (
        <ChoiceChips
          label={t("prixAchatPour")}
          options={[
            { value: "", label: t("unPour", { nom: unit }) },
            ...bases.map((b) => ({
              value: b.key,
              label: t("unPour", { nom: inSentence(b.nom) }),
            })),
          ]}
          value={chosen?.key ?? ""}
          onChange={onBasisChange}
        />
      ) : null}
      <FormField
        label={t("prixAchat", { nom: name })}
        id="prixAchat"
        error={error}
        hint={t("prixAchatAide")}
      >
        <Input
          id="prixAchat"
          inputMode="numeric"
          placeholder={t("montantPlaceholder")}
          aria-invalid={error !== null}
          {...input}
        />
      </FormField>
    </div>
  );
}
