"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useUpdateDiscountCeiling } from "../api/queries";

const STEP = 5;

/** Plafond de remise du vendeur (RG-04) : un « − 5 % + » qui enregistre à chaque pas. */
export function DiscountCeiling({ value, canEdit }: { value: number; canEdit: boolean }) {
  const t = useTranslations("reglages.plafond");
  const update = useUpdateDiscountCeiling();
  const set = (next: number): void => update.mutate(Math.min(100, Math.max(0, next)));
  const stepper =
    "press flex size-10 items-center justify-center rounded-full bg-card shadow-card disabled:opacity-40";

  return (
    <section className="flex items-center gap-3 rounded-card border border-border bg-card p-3.5 shadow-card">
      <div className="min-w-0 flex-1">
        <h2 className="text-[15px] font-bold leading-snug">{t("titre")}</h2>
        <p className="text-xs text-muted-foreground">{t("aide")}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1 rounded-full bg-muted p-1">
        <button
          type="button"
          className={stepper}
          disabled={!canEdit || update.isPending || value <= 0}
          onClick={() => set(value - STEP)}
        >
          <Minus className="size-4" aria-hidden />
          <span className="sr-only">{t("moins")}</span>
        </button>
        <output
          aria-live="polite"
          className="w-12 text-center text-[15px] font-bold tabular-nums"
        >
          {value} %
        </output>
        <button
          type="button"
          className={stepper}
          disabled={!canEdit || update.isPending || value >= 100}
          onClick={() => set(value + STEP)}
        >
          <Plus className="size-4" aria-hidden />
          <span className="sr-only">{t("plus")}</span>
        </button>
      </div>
    </section>
  );
}
