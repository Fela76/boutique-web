"use client";

import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ToastProvider } from "@/components/shared/Toast";
import { isApiError } from "@/lib/api/errors";
import { onFreshRead } from "@/lib/api/fresh-reads";
import { noteVisit } from "@/lib/navigation/history";

/**
 * Une session morte (401 après tentative de renouvellement par le proxy)
 * renvoie vers la connexion ; un mot de passe provisoire vers son écran.
 */
function handleGlobalError(error: unknown): void {
  if (!isApiError(error)) {
    return;
  }
  // Rechargement complet voulu : il vide le cache de la session morte.
  if (error.status === 401) {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- rechargement complet voulu
    window.location.assign("/connexion?expire=1");
  } else if (error.code === "MUST_CHANGE_PASSWORD") {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- hors composant : pas de routeur
    window.location.assign("/changer-mot-de-passe");
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(() => noteVisit(pathname), [pathname]);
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
        <ToastProvider>{children}</ToastProvider>
      </NuqsAdapter>
    </QueryClientProvider>
  );
}
