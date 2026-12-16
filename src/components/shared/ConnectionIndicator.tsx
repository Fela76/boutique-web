"use client";

import { CloudOff, RefreshCw, TriangleAlert, Wifi } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useOnlineStatus } from "@/lib/offline/use-online-status";
import { usePendingOperations } from "@/lib/offline/use-pending-operations";
import { useSyncState } from "@/lib/offline/use-sync-runtime";
import { cn } from "@/lib/utils";

const STATES = {
  enLigne: { Icon: Wifi, color: "bg-success-muted text-success" },
  horsLigne: { Icon: CloudOff, color: "bg-warning-muted text-warning" },
  synchronisation: { Icon: RefreshCw, color: "bg-primary/10 text-primary" },
  erreur: { Icon: TriangleAlert, color: "bg-destructive-muted text-destructive" },
};

/**
 * État de connexion toujours visible, en icône et en couleur, avec le nombre
 * d'opérations en attente (OFF-02). Le libellé reste lu par les lecteurs d'écran.
 */
export function ConnectionIndicator() {
  const t = useTranslations("connexionReseau");
  const online = useOnlineStatus();
  const pending = usePendingOperations();
  const { phase } = useSyncState();
  const state =
    phase === "error"
      ? "erreur"
      : !online
        ? "horsLigne"
        : phase === "syncing"
          ? "synchronisation"
          : "enLigne";
  const { Icon, color } = STATES[state];

  return (
    <Link
      href="/synchronisation"
      title={t(state)}
      className="inline-flex min-h-11 min-w-11 items-center justify-center"
    >
      <span
        role="status"
        className={cn("relative grid size-9 place-items-center rounded-full", color)}
      >
        <Icon
          aria-hidden
          className={cn(
            "size-5",
            state === "synchronisation" && "motion-safe:animate-spin",
          )}
        />
        <span className="sr-only">{t(state)}</span>
        {pending > 0 ? (
          <span className="absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full border border-current bg-background px-1 text-[11px] leading-none font-semibold">
            {pending}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
