import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  /** Chiffre clé, déjà formaté (montants par `lib/format`). */
  value: ReactNode;
  /**
   * `hero` : fond bleu nuit (Total, Encaissé) ; `plain` : carte claire ;
   * `onNavy` : pastille translucide sur un en-tête bleu nuit (Accueil).
   */
  tone?: "plain" | "hero" | "onNavy";
  /** Met le chiffre en jaune (Bénéfice estimé). */
  highlight?: boolean;
  className?: string;
}

/** Petite carte de chiffre : libellé en haut, valeur en gras dessous. */
export function StatCard({
  label,
  value,
  tone = "plain",
  highlight = false,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-[18px] px-3.5 py-3",
        tone === "plain" && "border border-border bg-card shadow-card",
        tone === "hero" && "hero-surface shadow-card",
        tone === "onNavy" && "border border-white/15 bg-white/10 text-white",
        className,
      )}
    >
      <p
        className={cn(
          "relative truncate text-xs font-semibold",
          tone === "plain" ? "text-muted-foreground" : "text-sidebar-foreground",
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          "relative mt-0.5 truncate text-base font-extrabold tabular-nums",
          highlight && "text-accent",
        )}
      >
        {value}
      </p>
    </div>
  );
}
