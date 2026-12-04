import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

/** Un chiffre clé : un titre gris, le montant en gras. */
export function Figure({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card className="flex flex-col gap-1 rounded-[18px] p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
      {hint !== undefined ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </Card>
  );
}

/** Une section d'un rapport, avec son titre. */
export function Block({ title, children }: { title: string; children: ReactNode }) {
  const id = `bloc-${title.replace(/\W+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-base font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Lignes « libellé … montant » séparées par un trait. */
export function Rows({
  rows,
  empty,
}: {
  rows: { key: string; label: ReactNode; sub?: string; value: string }[];
  empty: string;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-border rounded-card border border-border bg-card px-4 shadow-card">
      {rows.map((row) => (
        <li key={row.key} className="flex items-center justify-between gap-3 py-2.5">
          <span className="min-w-0">
            <span className="block truncate font-medium">{row.label}</span>
            {row.sub !== undefined ? (
              <span className="block text-sm text-muted-foreground">{row.sub}</span>
            ) : null}
          </span>
          <span className="shrink-0 font-semibold tabular-nums">{row.value}</span>
        </li>
      ))}
    </ul>
  );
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
