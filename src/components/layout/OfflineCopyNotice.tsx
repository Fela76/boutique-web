"use client";

import { CloudOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useSyncExternalStore } from "react";
import { formatTime } from "@/lib/format";
import { getServedAt, setServedAt, subscribeServedAt } from "@/lib/offline/read-cache";

/** Pastille montrée quand la page affiche la copie de l'appareil, avec l'heure de cette copie. */
export function OfflineCopyNotice({ pathname }: { pathname: string }) {
  const t = useTranslations("horsLigne");
  const servedAt = useSyncExternalStore(subscribeServedAt, getServedAt, () => null);
  // Chaque page redit elle-même si elle lit une copie.
  useEffect(() => () => setServedAt(null), [pathname]);
  if (servedAt === null) return null;
  return (
    <p
      role="status"
      className="mb-3 flex w-fit items-center gap-2 rounded-full bg-warning-muted px-3 py-1.5 text-sm font-medium"
    >
      <CloudOff aria-hidden className="size-4" />
      {t("donneesDe", { heure: formatTime(new Date(servedAt).toISOString()) })}
    </p>
  );
}
