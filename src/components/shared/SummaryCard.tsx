import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SummaryCardProps {
  label: string;
  /** Le chiffre clé, déjà formaté (montants par `lib/format`). */
  value: ReactNode;
  hint?: string;
  className?: string;
}

/** Carte héros bleu nuit en haut des listes (total des dettes, valeur du stock…). */
export function SummaryCard({ label, value, hint, className }: SummaryCardProps) {
  return (
    <section className={cn("hero-surface rounded-card p-5 shadow-card", className)}>
      <div className="relative">
        <p className="text-sm font-medium">{label}</p>
        <p className="mt-1 text-3xl font-extrabold tabular-nums text-white">
          {typeof value === "string" && /sGNF$/.test(value) ? (
            <>
              {value.replace(/sGNF$/, "")}{" "}
              <span className="text-base font-bold">GNF</span>
            </>
          ) : (
            value
          )}
        </p>
        {hint !== undefined ? <p className="mt-1 text-sm">{hint}</p> : null}
      </div>
    </section>
  );
}
