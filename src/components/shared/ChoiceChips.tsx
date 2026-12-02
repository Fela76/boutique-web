import { cn } from "@/lib/utils";

interface ChoiceChipsProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  invalid?: boolean;
}

/** Puces à choix unique (motifs de sortie ou de correction) : zones tactiles de 44 px. */
export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
  invalid = false,
}: ChoiceChipsProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              "min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors",
              option.value === value
                ? "border-primary bg-primary text-primary-foreground"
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
