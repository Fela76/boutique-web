"use client";

import { CloudOff, Wifi } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { formatTime } from "@/lib/format";
import { lastKeptAt } from "@/lib/offline/read-cache";
import { useOnlineStatus } from "@/lib/offline/use-online-status";
import { cn } from "@/lib/utils";

/** Dernier état annoncé : une page rechargée sans réseau ne répète pas le message. */
const STORAGE_KEY = "boutik.reseau-annonce";
const DURATION_MS = { offline: 4500, online: 3000 };

type Notice = { kind: "offline"; heure: string | null } | { kind: "online" };

/**
 * Message qui descend du haut de l'écran quand la connexion coupe, puis quand elle revient.
 * Il disparaît seul ; ensuite, l'icône de connexion suffit. Il ne reçoit jamais le toucher :
 * le haut de l'écran porte des boutons (Encaisser, retour…) et un message ne doit pas les avaler
 * pendant les secondes où il passe par-dessus (recette, 22/12 : « Encaisser » semblait mettre
 * 3 à 5 s à s'ouvrir hors ligne).
 */
export function ConnectionToast() {
  const t = useTranslations("connexionReseau.message");
  const online = useOnlineStatus();
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const kind = online ? "online" : "offline";
    if ((sessionStorage.getItem(STORAGE_KEY) ?? "online") === kind) return;
    let cancelled = false;
    void (online ? Promise.resolve(null) : lastKeptAt()).then((at) => {
      if (cancelled) return;
      sessionStorage.setItem(STORAGE_KEY, kind);
      setNotice(
        online
          ? { kind: "online" }
          : {
              kind: "offline",
              heure: at === null ? null : formatTime(new Date(at).toISOString()),
            },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [online]);

  useEffect(() => {
    if (notice === null) return;
    const timer = window.setTimeout(() => setNotice(null), DURATION_MS[notice.kind]);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const Icon = notice?.kind === "online" ? Wifi : CloudOff;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-[60] flex justify-center px-4"
    >
      {notice !== null ? (
        <div
          key={notice.kind}
          className="animate-modal pointer-events-none flex min-h-14 w-full max-w-sm items-center gap-3 rounded-2xl border border-border bg-card p-2.5 pr-4 text-left text-card-foreground shadow-modal"
        >
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-full",
              notice.kind === "online"
                ? "bg-success-muted text-success"
                : "bg-warning-muted text-warning",
            )}
          >
            <Icon aria-hidden className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold">
              {notice.kind === "online"
                ? t("enLigne")
                : notice.heure === null
                  ? t("horsLigne")
                  : t("horsLigneDonnees", { heure: notice.heure })}
            </span>
            <span className="block text-xs text-muted-foreground">
              {notice.kind === "online" ? t("enLigneDetail") : t("horsLigneDetail")}
            </span>
          </span>
        </div>
      ) : null}
    </div>
  );
}
