"use client";

import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormSection } from "@/components/shared/FormSection";
import { SaveBar } from "@/components/shared/SaveBar";
import { SwitchRow } from "@/components/shared/SwitchRow";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUnsavedGuard } from "@/lib/forms/use-unsaved-guard";
import { useBoutique, useUpdateBoutique } from "../api/queries";
import { LIMITS, type Boutique, type ReceiptForm } from "../api/schemas";
import { changedFields } from "../lib/changes";
import { useSaveFeedback } from "../lib/use-save-feedback";
import { SectionFrame } from "./SectionFrame";

const SWITCHES = [
  ["recuAfficheLogo", "logo"],
  ["recuAfficheAdresse", "adresse"],
  ["recuAfficheTelephones", "telephones"],
  ["recuAfficheLegal", "legal"],
  ["recuAfficheQr", "qr"],
] as const;

function toForm(boutique: Boutique): ReceiptForm {
  return {
    recuAfficheLogo: boutique.recuAfficheLogo,
    recuAfficheAdresse: boutique.recuAfficheAdresse,
    recuAfficheTelephones: boutique.recuAfficheTelephones,
    recuAfficheLegal: boutique.recuAfficheLegal,
    recuAfficheQr: boutique.recuAfficheQr,
    recuLargeurMm: boutique.recuLargeurMm === 58 ? 58 : 80,
    messageRecu: boutique.messageRecu ?? "",
  };
}

/**
 * Reçu (admin) : ce qu'il affiche, le message du bas, la largeur du ticket, et un aperçu en
 * direct. L'aperçu est dessiné par l'écran qui connaît le reçu (`renderPreview`).
 */
export function ReceiptSection({
  renderPreview,
}: {
  renderPreview: (boutique: Boutique, values: ReceiptForm) => ReactNode;
}) {
  const t = useTranslations("reglages");
  const boutique = useBoutique(true);
  return (
    <SectionFrame section="recu" title={t("sections.recu")}>
      {boutique.data !== undefined ? (
        <ReceiptFormView
          key={boutique.dataUpdatedAt}
          boutique={boutique.data}
          renderPreview={renderPreview}
        />
      ) : null}
    </SectionFrame>
  );
}

function ReceiptFormView({
  boutique,
  renderPreview,
}: {
  boutique: Boutique;
  renderPreview: (boutique: Boutique, values: ReceiptForm) => ReactNode;
}) {
  const t = useTranslations("reglages.recu");
  const tg = useTranslations("enregistrement");
  const initial = toForm(boutique);
  const [values, setValues] = useState<ReceiptForm>(initial);
  const update = useUpdateBoutique();
  const feedback = useSaveFeedback();
  const changes = changedFields(initial, values);
  const dirty = Object.keys(changes).length > 0;
  useUnsavedGuard(dirty, tg("quitter"));
  const set = <K extends keyof ReceiptForm>(key: K, value: ReceiptForm[K]): void =>
    setValues((current) => ({ ...current, [key]: value }));

  return (
    <div className="flex flex-col gap-3.5 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] xl:items-start">
      <div className="flex flex-col gap-3.5">
        <FormSection title={t("afficher")}>
          {SWITCHES.map(([key, label]) => (
            <SwitchRow
              key={key}
              label={t(label)}
              checked={values[key]}
              onChange={(checked) => set(key, checked)}
            />
          ))}
        </FormSection>
        <FormSection>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="recu-message">{t("message")}</Label>
            <Input
              id="recu-message"
              kind="text"
              maxLength={LIMITS.messageRecu}
              placeholder={t("messagePlaceholder")}
              value={values.messageRecu}
              onChange={(event) => set("messageRecu", event.target.value)}
            />
          </div>
          <ChoiceChips
            label={t("largeur")}
            options={[
              { value: "58", label: t("mm58") },
              { value: "80", label: t("mm80") },
            ]}
            value={String(values.recuLargeurMm)}
            onChange={(value) => set("recuLargeurMm", value === "58" ? 58 : 80)}
          />
          <p className="text-xs text-muted-foreground">{t("largeurAide")}</p>
        </FormSection>
      </div>
      <section
        aria-label={t("apercu")}
        className="flex flex-col gap-2 xl:sticky xl:top-4"
      >
        <h3 className="px-1 text-base font-bold">{t("apercu")}</h3>
        <p className="px-1 text-sm text-muted-foreground">{t("apercuAide")}</p>
        {renderPreview(boutique, values)}
      </section>
      <div className="xl:col-span-2">
        <SaveBar
          visible={dirty}
          pending={update.isPending}
          onSave={() => void feedback.after(update.mutateAsync(changes))}
          onCancel={() => setValues(initial)}
        />
      </div>
    </div>
  );
}
