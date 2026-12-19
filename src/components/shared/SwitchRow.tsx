import { cn } from "@/lib/utils";

/** Une ligne « libellé + interrupteur » (zone tactile de 44 px au moins). */
export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex min-h-12 items-center gap-3">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {hint !== undefined ? (
          <span className="block text-sm text-muted-foreground">{hint}</span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
      >
        <span
          className={cn(
            "flex h-7 w-12 items-center rounded-full p-0.5 transition-colors",
            checked ? "bg-primary" : "bg-border-strong",
          )}
        >
          <span
            className={cn(
              "size-6 rounded-full bg-background shadow-card transition-transform",
              checked && "translate-x-5",
            )}
          />
        </span>
      </button>
    </div>
  );
}
