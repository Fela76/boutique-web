"use client";

import { CloudOff, Wifi } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOnlineStatus } from "@/lib/offline/use-online-status";
import { usePendingOperations } from "@/lib/offline/use-pending-operations";
import { cn } from "@/lib/utils";

/** État de connexion toujours visible, avec les opérations en attente (OFF-02). */
export function ConnectionIndicator() {
  const t = useTranslations("connexionReseau");
  const online = useOnlineStatus();
  const pending = usePendingOperations();

  return (
    <span
      role="status"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
        online ? "bg-success/10 text-success" : "bg-warning/10 text-warning",
      )}
    >
      {online ? (
        <Wifi className="size-4" aria-hidden />
      ) : (
        <CloudOff className="size-4" aria-hidden />
      )}
      {online ? t("enLigne") : t("horsLigne")}
      {pending > 0 ? <span className="font-semibold">· {pending}</span> : null}
    </span>
  );
}
