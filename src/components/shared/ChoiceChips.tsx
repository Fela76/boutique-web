import { cn } from "@/lib/utils";

interface ChoiceChipsProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  invalid?: boolean;
  /** « success » : la puce choisie est verte (moyens de paiement du design). */
  tone?: "primary" | "success";
  /** Étiquette gardée pour les lecteurs d'écran seulement. */
  hideLabel?: boolean;
  /** Une seule ligne qui défile sur le côté (périodes du design). */
  scroll?: boolean;
}

/** Puces à choix unique (motifs de sortie ou de correction) : zones tactiles de 44 px. */
export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
  invalid = false,
  tone = "primary",
  hideLabel = false,
  scroll = false,
}: ChoiceChipsProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className={cn("text-sm font-medium", hideLabel && "sr-only")}>{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        className={cn(
          "flex gap-2",
          scroll
            ? "-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
            : "flex-wrap",
        )}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              "min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors",
              option.value === value
                ? tone === "success"
                  ? "border-success-muted bg-success-muted text-success"
                  : "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background hover:bg-muted",
              invalid && value === null && "border-destructive",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
