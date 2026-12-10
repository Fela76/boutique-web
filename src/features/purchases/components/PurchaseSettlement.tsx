"use client";

import { useTranslations } from "next-intl";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PAYMENT_METHODS } from "../api/schemas";
import { PAYMENT_CHOICES, type FormValues } from "../lib/purchase-draft";

const digitsOnly = (text: string): string => text.replace(/[^\d\s]/g, "");

/** Les deux questions qui évitent d'aller ailleurs : est-ce arrivé ? est-ce payé ? */
export function PurchaseSettlement({
  values,
  set,
  untrackable,
}: {
  values: FormValues;
  set: <K extends keyof FormValues>(key: K, value: FormValues[K]) => void;
  /** Reste à payer sans fiche fournisseur (RG-23). */
  untrackable: boolean;
}) {
  const t = useTranslations("achats.formulaire");
  const tMoyen = useTranslations("achats.detail.moyen");

  return (
    <>
      <Card className="flex flex-col gap-4 p-4">
        <ChoiceChips
          label={t("arrivee")}
          options={[
            { value: "OUI", label: t("arriveeOui") },
            { value: "NON", label: t("arriveeNon") },
          ]}
          value={values.arrive ? "OUI" : "NON"}
          onChange={(value) => set("arrive", value === "OUI")}
        />
        {values.arrive ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="purchase-frais">{t("frais")}</Label>
            <Input
              id="purchase-frais"
              inputMode="numeric"
              placeholder="0"
              value={values.frais}
              onChange={(event) => set("frais", digitsOnly(event.target.value))}
            />
            <p className="text-xs text-muted-foreground">{t("fraisAide")}</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("arriveePlusTard")}</p>
        )}
      </Card>

      <Card className="flex flex-col gap-4 p-4">
        <ChoiceChips
          label={t("paiement")}
          options={PAYMENT_CHOICES.map((value) => ({
            value,
            label: t(`paiementChoix.${value}`),
          }))}
          value={values.paiement}
          onChange={(value) => set("paiement", value)}
        />
        {values.paiement === "PARTIE" ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="purchase-paye">{t("paye")}</Label>
            <Input
              id="purchase-paye"
              inputMode="numeric"
              placeholder="0"
              value={values.paye}
              onChange={(event) => set("paye", digitsOnly(event.target.value))}
            />
          </div>
        ) : null}
        {values.paiement !== "RIEN" ? (
          <ChoiceChips
            label={t("moyen")}
            options={PAYMENT_METHODS.map((value) => ({ value, label: tMoyen(value) }))}
            value={values.moyen}
            onChange={(value) => set("moyen", value)}
          />
        ) : null}
        {untrackable ? (
          <p
            role="status"
            className="rounded-card bg-warning-muted p-3 text-sm text-warning"
          >
            {t("avertissementNonSuivi")}
          </p>
        ) : null}
      </Card>
    </>
  );
}
