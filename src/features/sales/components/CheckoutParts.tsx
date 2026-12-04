"use client";

import { Check, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { PAYMENT_METHODS, type PaymentMethod } from "@/components/shared/PaymentSheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatGNF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MAX_PAYMENTS, type CheckoutState } from "../lib/checkout-model";

/** Pastille de marque de chaque moyen de paiement. */
const MARKS: Record<PaymentMethod, { label: string; className: string }> = {
  ESPECES: { label: "GNF", className: "bg-primary text-primary-foreground" },
  ORANGE_MONEY: { label: "OM", className: "bg-brand-orange-money text-white" },
  MTN_MOMO: { label: "MTN", className: "bg-brand-mtn text-black" },
};

/** Montants rapides proposés en espèces (GNF). */
const QUICK_CASH = [5000, 10000, 20000, 50000, 100000] as const;

/** Les trois moyens de paiement, en cartes à choix unique. */
export function MethodCards({
  value,
  onChange,
}: {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
}) {
  const t = useTranslations("vente.paiement");
  const tt = useTranslations("paiement");
  return (
    <div
      role="radiogroup"
      aria-label={t("moyenTitre")}
      className="grid grid-cols-3 gap-2.5"
    >
      {PAYMENT_METHODS.map((method) => {
        const on = method === value;
        return (
          <button
            key={method}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(method)}
            className={cn(
              "press relative flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-[20px] border-2 bg-card px-2 py-3 text-sm font-bold",
              on ? "border-primary" : "border-border",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "flex size-9 items-center justify-center rounded-full text-xs font-extrabold",
                MARKS[method].className,
              )}
            >
              {MARKS[method].label}
            </span>
            {tt(`moyens.${method}`)}
            {on ? (
              <span
                aria-hidden
                className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
              >
                <Check className="size-3.5" />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Champ de montant en GNF, gros et lisible. */
export function AmountField({
  label,
  value,
  onChange,
  big = false,
  placeholder,
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  big?: boolean;
}) {
  return (
    <Label className="flex flex-col gap-1.5">
      {label}
      <Input
        inputMode="numeric"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={cn(big && "min-h-14 text-2xl font-extrabold tabular-nums")}
      />
    </Label>
  );
}

/** Boutons « Exact », 5 000, 10 000… sous le montant donné. */
export function QuickCash({
  exact,
  onPick,
}: {
  exact: number;
  onPick: (amount: number) => void;
}) {
  const t = useTranslations("vente.paiement");
  const chip =
    "press min-h-11 rounded-full border border-border-strong bg-card px-4 text-sm font-bold tabular-nums";
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={chip} onClick={() => onPick(exact)}>
        {t("exact")}
      </button>
      {QUICK_CASH.map((amount) => (
        <button
          key={amount}
          type="button"
          className={chip}
          onClick={() => onPick(amount)}
        >
          {formatGNF(amount)}
        </button>
      ))}
    </div>
  );
}

/** Paiement partagé : lignes en plus de la première, et bouton pour en ajouter. */
export function SplitRows({
  state,
  montants,
  onChange,
}: {
  state: CheckoutState;
  /** Montant réellement retenu pour chaque ligne. */
  montants: readonly number[];
  onChange: (state: CheckoutState) => void;
}) {
  const t = useTranslations("vente.paiement");
  const tt = useTranslations("paiement");
  const options = PAYMENT_METHODS.map((value) => ({
    value,
    label: tt(`moyens.${value}`),
  }));
  const update = (index: number, patch: Partial<CheckoutState["rows"][number]>) =>
    onChange({
      ...state,
      rows: state.rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    });

  return (
    <div className="flex flex-col gap-3">
      {state.rows.slice(1).map((row, offset) => {
        const index = offset + 1;
        return (
          <div
            key={index}
            className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <ChoiceChips
                label={t("moyen", { n: index + 1 })}
                options={options}
                value={row.moyen}
                onChange={(moyen) => update(index, { moyen })}
              />
              <button
                type="button"
                aria-label={t("retirer", { n: index + 1 })}
                onClick={() =>
                  onChange({ ...state, rows: state.rows.filter((_, i) => i !== index) })
                }
                className="press flex size-11 shrink-0 items-center justify-center rounded-full bg-muted"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <AmountField
              label={t("montant", { n: index + 1 })}
              value={
                row.texte ??
                (montants[index] === undefined ? "" : String(montants[index]))
              }
              onChange={(texte) => update(index, { texte })}
            />
          </div>
        );
      })}
      {state.rows.length < MAX_PAYMENTS ? (
        <button
          type="button"
          onClick={() =>
            onChange({
              ...state,
              rows: [...state.rows, { moyen: "ORANGE_MONEY", texte: "" }],
            })
          }
          className="press flex min-h-12 items-center justify-center gap-2 rounded-full border-[1.5px] border-dashed border-primary text-sm font-bold text-primary"
        >
          <Plus className="size-4" aria-hidden />
          {state.rows.length === 1 ? t("partager") : t("ajouter")}
        </button>
      ) : null}
    </div>
  );
}
