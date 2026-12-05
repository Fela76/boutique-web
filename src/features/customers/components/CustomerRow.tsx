import Link from "next/link";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatGNF } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Customer } from "../api/schemas";

/** Deux premières lettres du nom, pour la pastille. */
export function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase();
}

/** Ligne de la liste : pastille, nom, contact et téléphone, ce qu'on doit (ou « À jour »). */
export function CustomerRow({ customer }: { customer: Customer }) {
  const t = useTranslations("clients");
  const details = [customer.telephone, customer.quartier]
    .filter((part): part is string => part !== null)
    .join(" · ");

  return (
    <Link
      href={`/clients/${customer.id}`}
      className={cn(
        "flex min-h-16 items-center gap-3 py-3",
        !customer.actif && "opacity-60",
      )}
    >
      <span
        aria-hidden
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-primary"
      >
        {initials(customer.nom)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{customer.nom}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {details === "" ? t("sansContact") : details}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {customer.dette > 0 ? (
          <span className="text-sm font-bold text-destructive tabular-nums">
            {formatGNF(customer.dette)}
          </span>
        ) : (
          <span className="text-sm font-semibold text-success">{t("aJour")}</span>
        )}
        {customer.actif ? null : <StatusBadge>{t("desactive")}</StatusBadge>}
      </span>
    </Link>
  );
}
