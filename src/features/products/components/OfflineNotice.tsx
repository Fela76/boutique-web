"use client";

import { CloudOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatDate } from "@/lib/format";
import { useCatalogSyncedAt } from "@/lib/offline/use-catalog-sync";

/**
 * Hors ligne, dit d'où viennent les produits affichés : de la copie de
 * l'appareil, et de quand elle date. À n'afficher que sans réseau.
 */
export function OfflineNotice() {
  const t = useTranslations("horsLigne");
  const syncedAt = useCatalogSyncedAt();
  if (syncedAt === undefined) return null;
  return (
    <p
      role="status"
      className="mb-3 flex items-start gap-2 rounded-[18px] bg-warning-muted p-3 text-sm text-warning"
    >
      <CloudOff className="mt-0.5 size-4 shrink-0" aria-hidden />
      {syncedAt === null
        ? t("sansCopie")
        : t("avertissement", { date: formatDate(syncedAt) })}
    </p>
  );
}
