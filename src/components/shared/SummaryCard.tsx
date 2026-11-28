import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SummaryCardProps {
  label: string;
  /** Le chiffre clé, déjà formaté (montants par `lib/format`). */
  value: ReactNode;
  hint?: string;
  className?: string;
}

/** Carte de résumé bleu nuit en haut des listes (total des dettes, valeur du stock…). */
export function SummaryCard({ label, value, hint, className }: SummaryCardProps) {
  return (
    <section
      className={cn(
        "rounded-card bg-linear-to-br from-sidebar to-hero-from p-5 text-sidebar-foreground shadow-sm",
        className,
      )}
    >
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-1 text-3xl font-extrabold text-sidebar-active">{value}</p>
      {hint !== undefined ? <p className="mt-1 text-sm">{hint}</p> : null}
    </section>
  );
}
