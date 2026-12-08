"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { usePendingOperations } from "@/lib/offline/use-pending-operations";

/**
 * Enregistre le service worker (production seulement) et propose la mise à jour
 * quand une nouvelle version attend. On ne recharge jamais tant que des opérations
 * attendent d'être envoyées.
 */
export function RegisterServiceWorker() {
  const t = useTranslations("miseAJour");
  const pending = usePendingOperations();
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return;
    }
    let reloading = false;
    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          setWaiting(registration.waiting);
        }
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              setWaiting(worker);
            }
          });
        });
      })
      .catch(() => undefined);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  if (waiting === null) return null;
  const blocked = pending > 0;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-20 z-50 flex items-center justify-between gap-3 rounded-field border border-border bg-card p-3 text-sm text-foreground shadow-card md:bottom-4 md:left-auto md:max-w-sm"
    >
      <span>{blocked ? t("attendre", { nombre: pending }) : t("disponible")}</span>
      <button
        type="button"
        disabled={blocked}
        onClick={() => waiting.postMessage({ type: "SKIP_WAITING" })}
        className="min-h-11 rounded-lg bg-primary px-4 font-medium text-primary-foreground disabled:opacity-50"
      >
        {t("appliquer")}
      </button>
    </div>
  );
}
