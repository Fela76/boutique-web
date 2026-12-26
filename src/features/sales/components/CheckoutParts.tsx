"use client";

import { Check, Plus, X } from "lucide-react";
import { guardValue } from "@/lib/validation";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { PAYMENT_METHODS, type PaymentMethod } from "@/components/shared/PaymentSheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatGNF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MAX_PAYMENTS, type CheckoutState } from "../lib/checkout-model";

/** Pastille de marque de chaque moyen de paiement. */
const MARKS: Record<PaymentMethod, { label: string; className: string }> = {
  ESPECES: { label: "GNF", className: "bg-success-muted text-success" },
  ORANGE_MONEY: { label: "OM", className: "bg-brand-orange-money text-white" },
  MTN_MOMO: { label: "MTN", className: "bg-brand-mtn text-black" },
};

/** Montants rapides proposés en espèces (GNF). */
const QUICK_CASH = [5000, 10000, 20000, 50000, 100000] as const;

/** Les trois moyens de paiement, en cartes à choix unique. */
export function MethodCards({
  value,
  methods,
  onChange,
}: {
  value: PaymentMethod;
  /** Les moyens que la boutique accepte (Réglages > Ventes et paiements). */
  methods: readonly PaymentMethod[];
  onChange: (method: PaymentMethod) => void;
}) {
  const t = useTranslations("vente.paiement");
  const tt = useTranslations("paiement");
  return (
    <div
      role="radiogroup"
      aria-label={t("moyenTitre")}
      className={cn(
        "grid gap-2.5",
        methods.length >= 3
          ? "grid-cols-3"
          : methods.length === 2
            ? "grid-cols-2"
            : "grid-cols-1",
      )}
    >
      {PAYMENT_METHODS.filter((method) => methods.includes(method)).map((method) => {
        const on = method === value;
        return (
          <button
            key={method}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(method)}
            className={cn(
              "press relative flex min-h-[88px] flex-col items-start justify-between gap-2 rounded-card border-2 bg-card p-3 text-left text-sm font-bold",
              on ? "border-primary" : "border-border",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "flex h-7 min-w-10 items-center justify-center rounded-tile px-1.5 text-xs font-extrabold",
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
  autoFocus = false,
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  big?: boolean;
  /** Le curseur est dans le champ dès l'ouverture (et le clavier chiffré s'affiche sur téléphone). */
  autoFocus?: boolean;
}) {
  const id = useId();
  if (big) {
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{label}</Label>
        <span className="flex items-baseline gap-2 border-b-2 border-primary">
          <input
            id={id}
            inputMode="numeric"
            autoFocus={autoFocus}
            // Un prix déjà écrit est sélectionné : la première touche le remplace.
            onFocus={(event) => event.currentTarget.select()}
            enterKeyHint="done"
            value={value}
            placeholder={placeholder ?? "0"}
            onChange={(event) => onChange(guardValue("amount", event.target.value))}
            className="min-h-14 min-w-0 flex-1 bg-transparent text-[32px] font-extrabold tabular-nums outline-none placeholder:text-subtle"
          />
          <span aria-hidden className="text-sm font-medium text-muted-foreground">
            GNF
          </span>
        </span>
      </div>
    );
  }
  return (
    <Label className="flex flex-col gap-1.5">
      {label}
      <Input
        kind="amount"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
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
    <div className="grid grid-cols-3 gap-2">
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
          {formatGNF(amount).replace(/\sGNF$/, "")}
        </button>
      ))}
    </div>
  );
}

/** Paiement partagé : lignes en plus de la première, et bouton pour en ajouter. */
export function SplitRows({
  state,
  montants,
  methods,
  onChange,
}: {
  state: CheckoutState;
  methods: readonly PaymentMethod[];
  /** Montant réellement retenu pour chaque ligne. */
  montants: readonly number[];
  onChange: (state: CheckoutState) => void;
}) {
  const t = useTranslations("vente.paiement");
  const tt = useTranslations("paiement");
  const options = PAYMENT_METHODS.filter((value) => methods.includes(value)).map(
    (value) => ({
      value,
      label: tt(`moyens.${value}`),
    }),
  );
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
            className="flex flex-col gap-3 rounded-card border border-border bg-card p-4"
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
