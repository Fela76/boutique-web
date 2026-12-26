import { supplierHref } from "@/lib/routes";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { PendingMark } from "@/components/shared/PendingMark";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatGNF, formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Supplier } from "../api/schemas";

/** Deux premières lettres du nom, pour la pastille. */
export function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase();
}

/** Ligne de la liste : pastille, nom, contact et téléphone, ce qu'on doit (ou « À jour »). */
export function SupplierRow({ supplier }: { supplier: Supplier }) {
  const t = useTranslations("fournisseurs");
  const details = [
    supplier.contact,
    supplier.telephone === null ? null : formatPhone(supplier.telephone),
    supplier.quartier,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");

  return (
    <Link
      href={supplierHref(supplier.id)}
      className={cn(
        "flex min-h-16 items-center gap-3 py-3",
        !supplier.actif && "opacity-60",
      )}
    >
      <span
        aria-hidden
        className="flex size-11 shrink-0 items-center justify-center rounded-field bg-muted text-sm font-bold text-primary"
      >
        {initials(supplier.nom)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{supplier.nom}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {details === "" ? t("sansContact") : details}
        </span>
        {supplier.enAttente === true ? <PendingMark /> : null}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {supplier.dette > 0 ? (
          <span className="text-sm font-bold text-destructive tabular-nums">
            {formatGNF(supplier.dette)}
          </span>
        ) : (
          <span className="text-sm font-semibold text-success">{t("aJour")}</span>
        )}
        {supplier.actif ? null : <StatusBadge>{t("desactive")}</StatusBadge>}
      </span>
    </Link>
  );
}
