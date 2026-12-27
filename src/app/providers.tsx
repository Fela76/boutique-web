"use client";

import "@/lib/zod-csp";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ToastProvider } from "@/components/shared/Toast";
import { AccountDisabledBanner } from "@/components/layout/AccountDisabledBanner";
import { DeviceBinder } from "@/components/layout/DeviceBinder";
import { isApiError } from "@/lib/api/errors";
import { currentDeadline, noteAccountDisabled } from "@/lib/auth/account-disabled";
import { onFreshRead } from "@/lib/api/fresh-reads";
import { clearOfflineSession } from "@/lib/auth/offline-session";
import { getDb } from "@/lib/offline/db";
import { noteVisit } from "@/lib/navigation/history";
import {
  CHANGE_PASSWORD_PATH,
  LOGIN_PATH,
  redirectTo,
  registerNavigator,
} from "@/lib/navigation/redirects";

/**
 * Une session morte (401 après tentative de renouvellement par le proxy)
 * renvoie vers la connexion ; un mot de passe provisoire vers son écran.
 */
export function handleGlobalError(error: unknown): void {
  if (!isApiError(error)) {
    return;
  }
  if (error.code === "ACCOUNT_DISABLED") {
    // Compte désactivé pendant la session : un message, puis la déconnexion 60 s plus tard.
    noteAccountDisabled();
  } else if (error.code === "DEVICE_REVOKED" && error.status === 401) {
    // Appareil retiré par l'administrateur : déconnecté tout de suite, avec le motif.
    redirectTo(`${LOGIN_PATH}?appareil=1`, { reload: true });
  } else if (error.status === 401 && currentDeadline() === null) {
    // (Pendant le compte à rebours d'un compte désactivé, les 401 qui suivent ne coupent rien.)
    // Le serveur a refusé la session (changement de mot de passe, déconnexion forcée) : la
    // copie de connexion hors ligne de cet appareil n'a plus lieu d'être.
    try {
      void clearOfflineSession(getDb()).catch(() => undefined);
    } catch {
      // Pas de base locale (navigateur sans IndexedDB) : rien à effacer.
    }
    // Rechargement complet voulu : il vide le cache de la session morte.
    redirectTo(`${LOGIN_PATH}?expire=1`, { reload: true });
  } else if (error.code === "MUST_CHANGE_PASSWORD") {
    // Sans rechargement, et jamais vers l'écran où l'on est déjà (sinon : boucle).
    redirectTo(CHANGE_PASSWORD_PATH);
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => noteVisit(pathname), [pathname]);
  useEffect(() => {
    registerNavigator((path) => router.replace(path));
    return () => registerNavigator(null);
  }, [router]);
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({ onError: handleGlobalError }),
        defaultOptions: {
          queries: {
            // Sans cela, TanStack Query met les requêtes en pause hors ligne : les écrans
            // tournent sans fin au lieu de lire la copie de l'appareil.
            networkMode: "always",
            refetchOnReconnect: true,
            retry: (count, error) =>
              navigator.onLine &&
              !(isApiError(error) && error.status >= 400 && error.status < 500) &&
              count < 2,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );
  useEffect(() => onFreshRead(() => void client.invalidateQueries()), [client]);
  return (
    <QueryClientProvider client={client}>
      <NuqsAdapter>
        <ToastProvider>
          {children}
          <AccountDisabledBanner />
          <DeviceBinder />
        </ToastProvider>
      </NuqsAdapter>
    </QueryClientProvider>
  );
}
