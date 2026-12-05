import { Check, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Rangée de « À surveiller » : pastille d'icône, titre, précision, flèche ronde. */
export function WatchRow({
  href,
  icon,
  label,
  note,
  highlighted,
  tone = "warning",
}: {
  href: string;
  icon: ReactNode;
  label: string;
  note: string;
  /** Mise en avant (il y a quelque chose à traiter) : fond beige et flèche bleu nuit. */
  highlighted: boolean;
  /** Couleur de l'icône quand la rangée n'est pas mise en avant. */
  tone?: "warning" | "danger";
}) {
  return (
    <Link
      href={href}
      className={cn(
        "press flex min-h-14 items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors",
        highlighted && "bg-muted",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full",
          highlighted
            ? "bg-primary text-accent"
            : tone === "danger"
              ? "bg-muted text-destructive"
              : "bg-muted text-warning",
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{label}</span>
        <span className="block truncate text-[13px] text-muted-foreground">{note}</span>
      </span>
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full border",
          highlighted
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border-strong bg-card",
        )}
      >
        <ChevronRight className="size-4" />
      </span>
    </Link>
  );
}

/** Pastille ronde d'une vente : coche verte, ou croix rouge si elle est annulée. */
export function SaleMark({ cancelled }: { cancelled: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full",
        cancelled
          ? "bg-destructive-muted text-destructive"
          : "bg-success-muted text-success",
      )}
    >
      {cancelled ? <X className="size-4" /> : <Check className="size-4" />}
    </span>
  );
}
