"use client";

import { CloudOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCatalogSyncedAt } from "@/lib/offline/use-catalog-sync";

/**
 * Hors ligne, prévient seulement si l'appareil n'a encore aucune copie des produits.
 * Quand la copie existe, la liste s'affiche sans bandeau. À n'afficher que sans réseau.
 */
export function OfflineNotice() {
  const t = useTranslations("horsLigne");
  const syncedAt = useCatalogSyncedAt();
  if (syncedAt !== null) return null;
  return (
    <p
      role="status"
      className="mb-3 flex items-start gap-2 rounded-card bg-warning-muted p-3 text-sm text-warning"
    >
      <CloudOff className="mt-0.5 size-4 shrink-0" aria-hidden />
      {t("sansCopie")}
    </p>
  );
}
