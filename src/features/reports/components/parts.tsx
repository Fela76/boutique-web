import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Carte blanche avec un titre : un bloc du rapport. */
export function Panel({
  title,
  aside,
  children,
}: {
  title: string;
  /** Texte à droite du titre (par exemple le total des pertes). */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const id = `bloc-${title.replace(/\W+/g, "-")}`;
  return (
    <section
      aria-labelledby={id}
      className="rounded-card border border-border bg-card p-4 shadow-card"
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-[17px] font-extrabold">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Un chiffre clé : titre gris, montant en gras, « GNF » en petit. */
export function StatTile({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  /** Le montant déjà formaté (« 1 498 000 GNF »). */
  value: string;
  hint?: string;
  tone?: "default" | "success";
}) {
  const [amount, unit] = splitUnit(value);
  return (
    <div className="rounded-card border border-border bg-card p-4 shadow-card">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1.5 text-[22px] font-extrabold tabular-nums",
          tone === "success" && "text-success",
        )}
      >
        {amount}
        {unit !== null ? (
          <span className="mt-0.5 block text-xs font-medium text-subtle">{unit}</span>
        ) : null}
      </p>
      {hint !== undefined ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** « 1 498 000 GNF » → [« 1 498 000 », « GNF »] ; autre texte : tel quel. */
function splitUnit(value: string): [string, string | null] {
  const match = /^(.*\S)\s(GNF)$/.exec(value);
  return match?.[1] !== undefined && match[2] !== undefined
    ? [match[1], match[2]]
    : [value, null];
}

/** Ligne « libellé … montant » avec une barre : sa part du total. */
export function BarRow({
  label,
  value,
  share,
  barClassName = "bg-primary",
}: {
  label: string;
  value: string;
  /** Entre 0 et 1. */
  share: number;
  barClassName?: string;
}) {
  return (
    <li className="py-1.5">
      <div className="flex items-baseline justify-between gap-3 text-[15px]">
        <span className="min-w-0 truncate font-medium">{label}</span>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
          {value}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          className={cn("h-full rounded-full", barClassName)}
          style={{ width: `${Math.max(2, Math.min(1, share) * 100)}%` }}
        />
      </div>
    </li>
  );
}

/** Ligne de liste : texte à gauche (avec sous-texte), valeur à droite. */
export function ListRow({
  label,
  sub,
  value,
  lead,
}: {
  label: ReactNode;
  sub?: string;
  value: string;
  lead?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      {lead}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{label}</span>
        {sub !== undefined ? (
          <span className="block truncate text-[13px] text-muted-foreground">{sub}</span>
        ) : null}
      </span>
      <span className="shrink-0 font-bold tabular-nums">{value}</span>
    </li>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function Loading({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="h-40 animate-pulse rounded-card bg-muted"
    />
  );
}
