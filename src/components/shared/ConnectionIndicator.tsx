"use client";

import { CloudOff, TriangleAlert, Wifi } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useOnlineStatus } from "@/lib/offline/use-online-status";
import { usePendingOperations } from "@/lib/offline/use-pending-operations";
import { useSyncState } from "@/lib/offline/use-sync-runtime";
import { cn } from "@/lib/utils";

/** État de connexion toujours visible, avec les opérations en attente (OFF-02). */
/** `compact` : icône seule (rail de la tablette), le texte reste pour les lecteurs d'écran. */
export function ConnectionIndicator({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("connexionReseau");
  const online = useOnlineStatus();
  const pending = usePendingOperations();
  const failed = useSyncState().phase === "error";

  return (
    <Link href="/synchronisation" className="inline-flex min-h-11 items-center">
      <span
        role="status"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold",
          failed
            ? "bg-destructive-muted text-destructive"
            : online
              ? "bg-success-muted text-success"
              : "bg-warning-muted text-warning",
        )}
      >
        {failed ? (
          <TriangleAlert className="size-4" aria-hidden />
        ) : online ? (
          <Wifi className="size-4" aria-hidden />
        ) : (
          <CloudOff className="size-4" aria-hidden />
        )}
        <span className={compact ? "sr-only" : undefined}>
          {failed ? t("erreur") : online ? t("enLigne") : t("horsLigne")}
        </span>
        {pending > 0 ? <span className="font-semibold">· {pending}</span> : null}
      </span>
    </Link>
  );
}
