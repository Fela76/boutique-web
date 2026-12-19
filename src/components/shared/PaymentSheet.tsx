"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatGNF } from "@/lib/format";

export const PAYMENT_METHODS = ["ESPECES", "ORANGE_MONEY", "MTN_MOMO"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Un montant saisi : « 500 000 » ou « 500000 » ; `null` si ce n'est pas un nombre entier. */
export function parsePaymentAmount(text: string): number | null {
  const cleaned = text.replace(/\s/g, "");
  return /^\d+$/.test(cleaned) ? Number(cleaned) : null;
}

/**
 * « Payer » : un montant (jamais plus que le reste dû) et un moyen de paiement.
 * « Tout payer » remplit le reste dû exact. Sert aux achats et aux fournisseurs.
 */
export function PaymentSheet({
  open,
  title,
  subtitle,
  submitLabel,
  resteDu,
  pending,
  error,
  onSubmit,
  onClose,
  methods = PAYMENT_METHODS,
}: {
  open: boolean;
  title: string;
  /** Sous le titre ; par défaut « Reste dû : … ». */
  subtitle?: string;
  /** Texte du bouton ; par défaut « Enregistrer le paiement ». */
  submitLabel?: string;
  /** Le plafond du paiement, GNF. */
  resteDu: number;
  pending: boolean;
  /** Erreur du serveur à afficher (le montant trop grand est vérifié ici). */
  error: string | null;
  onSubmit: (montant: number, moyen: PaymentMethod) => void;
  onClose: () => void;
  /** Les moyens proposés ; par défaut tous (un achat se paie comme on veut, un encaissement suit les réglages). */
  methods?: readonly PaymentMethod[];
}) {
  const t = useTranslations("paiement");
  const [text, setText] = useState("");
  const [moyen, setMoyen] = useState<PaymentMethod>("ESPECES");
  const [localError, setLocalError] = useState<string | null>(null);

  function submit(event: FormEvent): void {
    event.preventDefault();
    const amount = parsePaymentAmount(text);
    if (amount === null || amount <= 0) {
      setLocalError(t("erreurs.montant"));
      return;
    }
    if (amount > resteDu) {
      setLocalError(t("erreurs.depasse", { reste: formatGNF(resteDu) }));
      return;
    }
    setLocalError(null);
    onSubmit(amount, moyen);
  }

  return (
    <FullScreenSheet
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <Button
          type="submit"
          form="payment-form"
          size="lg"
          className="w-full"
          disabled={pending}
        >
          {pending ? t("enCours") : (submitLabel ?? t("valider"))}
        </Button>
      }
    >
      <form
        id="payment-form"
        onSubmit={submit}
        className="flex flex-col gap-5"
        noValidate
      >
        <p className="text-sm text-muted-foreground tabular-nums">
          {subtitle ?? t("resteDu", { montant: formatGNF(resteDu) })}
        </p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="payment-amount">{t("montant")}</Label>
          <div className="flex gap-2">
            <Input
              id="payment-amount"
              inputMode="numeric"
              placeholder="0"
              className="h-14 flex-1 bg-muted text-[22px] font-bold"
              value={text}
              aria-invalid={localError !== null}
              onChange={(event) => setText(event.target.value.replace(/[^\d\s]/g, ""))}
            />
            <Button
              type="button"
              variant="outline"
              className="h-14 shrink-0 rounded-full"
              onClick={() => setText(String(resteDu))}
            >
              {t("toutPayer")}
            </Button>
          </div>
        </div>
        <ChoiceChips
          label={t("moyen")}
          options={PAYMENT_METHODS.filter((value) => methods.includes(value)).map(
            (value) => ({
              value,
              label: t(`moyens.${value}`),
            }),
          )}
          value={moyen}
          onChange={setMoyen}
          tone="success"
          hideLabel
        />
        <FormError message={localError ?? error} />
      </form>
    </FullScreenSheet>
  );
}
