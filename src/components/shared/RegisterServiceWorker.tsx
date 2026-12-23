"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { usePendingOperations } from "@/lib/offline/use-pending-operations";
import { startInstallCapture } from "@/lib/pwa/install-app";
import { publishUpdate } from "@/lib/pwa/update-available";

/**
 * Enregistre le service worker (production seulement) et propose la mise à jour
 * quand une nouvelle version attend. On ne recharge jamais tant que des opérations
 * attendent d'être envoyées.
 */
export function RegisterServiceWorker() {
  const t = useTranslations("miseAJour");
  const pending = usePendingOperations();
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const pathname = usePathname();
  const registered = useRef(false);
  const updateAsked = useRef(false);

  // Le navigateur n'annonce « installable » qu'une fois : on l'écoute dès le premier écran.
  useEffect(() => {
    startInstallCapture();
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return;
    }
    // On ne recharge que si le commerçant a touché « Mettre à jour » : la première
    // installation (ou le remplacement de la v1) ne doit pas vider un panier en cours.
    const onControllerChange = () => {
      if (!updateAsked.current) return;
      updateAsked.current = false;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  // Réessayé à chaque changement de page tant que ce n'est pas fait : un premier essai
  // raté sur /connexion (réseau faible) est rattrapé juste après la connexion.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return;
    }
    if (registered.current) return;
    registered.current = true;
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
      .catch(() => {
        registered.current = false;
      });
  }, [pathname]);

  // « À propos » propose aussi « Recharger » quand une version attend.
  useEffect(() => {
    publishUpdate(waiting, () => {
      updateAsked.current = true;
    });
    return () => publishUpdate(null, null);
  }, [waiting]);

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
        onClick={() => {
          updateAsked.current = true;
          waiting.postMessage({ type: "SKIP_WAITING" });
        }}
        className="min-h-11 rounded-lg bg-primary px-4 font-medium text-primary-foreground disabled:opacity-50"
      >
        {t("appliquer")}
      </button>
    </div>
  );
}
