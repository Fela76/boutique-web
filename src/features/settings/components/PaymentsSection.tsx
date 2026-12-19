"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { FormError } from "@/components/shared/FormError";
import { FormSection } from "@/components/shared/FormSection";
import { SaveBar } from "@/components/shared/SaveBar";
import { SwitchRow } from "@/components/shared/SwitchRow";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUnsavedGuard } from "@/lib/forms/use-unsaved-guard";
import { useBoutique, useUpdateBoutique } from "../api/queries";
import {
  LIMITS,
  PAYMENT_METHOD_VALUES,
  type Boutique,
  type PaymentMethodValue,
  type PaymentsForm,
} from "../api/schemas";
import { changedFields } from "../lib/changes";
import { useSaveFeedback } from "../lib/use-save-feedback";
import { SectionFrame } from "./SectionFrame";

/** Ventes et paiements (admin) : moyens de paiement actifs (au moins un) et numéro marchand. */
export function PaymentsSection() {
  const t = useTranslations("reglages");
  const boutique = useBoutique(true);
  return (
    <SectionFrame section="paiements" title={t("sections.paiements")}>
      {boutique.data !== undefined ? (
        <PaymentsFormView key={boutique.dataUpdatedAt} boutique={boutique.data} />
      ) : null}
    </SectionFrame>
  );
}

function PaymentsFormView({ boutique }: { boutique: Boutique }) {
  const t = useTranslations("reglages.paiements");
  const tp = useTranslations("paiement.moyens");
  const tg = useTranslations("enregistrement");
  const initial: PaymentsForm = {
    moyensPaiement: boutique.moyensPaiement,
    numeroMarchand: boutique.numeroMarchand ?? "",
  };
  const [values, setValues] = useState<PaymentsForm>(initial);
  const update = useUpdateBoutique();
  const feedback = useSaveFeedback();
  const changes = changedFields(initial, values);
  const dirty = Object.keys(changes).length > 0;
  useUnsavedGuard(dirty, tg("quitter"));

  const toggle = (method: PaymentMethodValue, on: boolean): void => {
    const active = on
      ? [...values.moyensPaiement, method]
      : values.moyensPaiement.filter((m) => m !== method);
    // Au moins un moyen reste actif : on refuse de couper le dernier.
    if (active.length === 0) return;
    setValues({ ...values, moyensPaiement: active });
  };
  const onlyOne = values.moyensPaiement.length === 1;

  return (
    <div className="flex flex-col gap-3.5">
      <FormSection title={t("moyens")} hint={t("aide")}>
        {PAYMENT_METHOD_VALUES.map((method) => {
          const checked = values.moyensPaiement.includes(method);
          return (
            <SwitchRow
              key={method}
              label={tp(method)}
              checked={checked}
              disabled={checked && onlyOne}
              onChange={(on) => toggle(method, on)}
            />
          );
        })}
        <FormError message={onlyOne ? t("auMoinsUn") : null} />
      </FormSection>
      <FormSection>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="numero-marchand">{t("numeroMarchand")}</Label>
          <Input
            id="numero-marchand"
            type="tel"
            inputMode="tel"
            maxLength={LIMITS.telephone}
            value={values.numeroMarchand}
            onChange={(event) =>
              setValues({ ...values, numeroMarchand: event.target.value })
            }
          />
          <p className="text-xs text-muted-foreground">{t("numeroAide")}</p>
        </div>
      </FormSection>
      <SaveBar
        visible={dirty}
        pending={update.isPending}
        onSave={() => void feedback.after(update.mutateAsync(changes))}
        onCancel={() => setValues(initial)}
      />
    </div>
  );
}
