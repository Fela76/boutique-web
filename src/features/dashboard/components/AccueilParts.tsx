import { Check, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Rangée de « À surveiller » : icône, titre, précision, flèche. */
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
  /** Il y a quelque chose à traiter : l'explication passe en gras et à la couleur du texte. */
  highlighted: boolean;
  tone?: "warning" | "danger";
}) {
  return (
    <Link href={href} className="press flex min-h-16 items-center gap-3.5 py-3">
      <span
        aria-hidden
        className={cn(
          "flex size-10 shrink-0 items-center justify-center",
          tone === "danger" ? "text-destructive" : "text-warning",
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold">{label}</span>
        <span
          className={cn(
            "block truncate text-sm",
            highlighted ? "font-bold text-foreground" : "text-muted-foreground",
          )}
        >
          {note}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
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

/**
 * Les trois chiffres du jour dans un seul conteneur. Sur téléphone, les ventes
 * en grand sur toute la largeur, puis l'encaissé et le bénéfice côte à côte
 * (les gros montants tiennent même à 320 px) ; à partir de la tablette, trois
 * colonnes égales.
 */
export function DayFigures({
  labels,
  ventes,
  encaisse,
  benefice,
  beneficeNote,
}: {
  labels: { ventes: string; encaisse: string; benefice: string };
  ventes: string;
  encaisse: string;
  benefice: string;
  /** « Calculé sur 80 % des ventes » : seulement quand le coût de certaines ventes est inconnu. */
  beneficeNote?: string;
}) {
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-card border border-white/15 bg-white/10 text-white md:grid-cols-3">
      <div className="col-span-2 min-w-0 border-b border-white/15 px-4 py-3.5 md:col-span-1 md:border-b-0 md:border-r">
        <p className="text-xs font-semibold text-sidebar-foreground">{labels.ventes}</p>
        <p className="mt-0.5 text-[28px] font-extrabold leading-tight tracking-[-0.02em] tabular-nums md:text-xl">
          {ventes}
        </p>
      </div>
      <div className="min-w-0 border-r border-white/15 px-4 py-3">
        <p className="text-xs font-semibold text-sidebar-foreground">{labels.encaisse}</p>
        <p className="mt-0.5 text-[17px] font-extrabold tabular-nums md:text-xl">
          {encaisse}
        </p>
      </div>
      <div className="min-w-0 px-4 py-3">
        <p className="text-xs font-semibold text-sidebar-foreground">{labels.benefice}</p>
        <p className="mt-0.5 text-[17px] font-extrabold text-accent tabular-nums md:text-xl">
          {benefice}
        </p>
        {beneficeNote === undefined ? null : (
          <p className="mt-0.5 text-[11px] text-sidebar-foreground">{beneficeNote}</p>
        )}
      </div>
    </div>
  );
}
