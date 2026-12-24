"use client";

import { Minus, Plus } from "lucide-react";
import { FormError } from "@/components/shared/FormError";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** « 2,5 » → 2.5 ; vide ou invalide : 0 (le champ reste modifiable). */
function asNumber(text: string): number {
  const value = Number(text.replace(/[\s  ]/g, "").replace(",", "."));
  return Number.isFinite(value) ? value : 0;
}

/**
 * Une quantité à taper (clavier de chiffres) ou à régler avec − et +, comme dans le panier.
 * Les boutons font 44 px ; la valeur reste du texte pour garder ce que la personne tape.
 */
export function QuantityField({
  id,
  label,
  value,
  onChange,
  decimal,
  hint,
  error,
  lessLabel,
  moreLabel,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Kilo, litre… : les décimales sont permises. */
  decimal: boolean;
  hint?: string;
  error?: string | null;
  lessLabel: string;
  moreLabel: string;
}) {
  function step(delta: number): void {
    const next = Math.max(0, Math.round((asNumber(value) + delta) * 1000) / 1000);
    onChange(String(next).replace(".", ","));
  }
  const button =
    "press flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong bg-card hover:bg-muted";
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={button}
          aria-label={lessLabel}
          onClick={() => step(-1)}
        >
          <Minus className="size-5" aria-hidden />
        </button>
        <Input
          id={id}
          inputMode={decimal ? "decimal" : "numeric"}
          autoComplete="off"
          placeholder="0"
          className="text-center text-lg font-bold"
          value={value}
          aria-invalid={error !== undefined && error !== null}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className={button}
          aria-label={moreLabel}
          onClick={() => step(1)}
        >
          <Plus className="size-5" aria-hidden />
        </button>
      </div>
      {hint !== undefined && !error ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
      <FormError message={error ?? null} />
    </div>
  );
}
