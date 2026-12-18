import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import { ToastProvider } from "@/components/shared/Toast";
import messages from "../../messages/fr.json";

/** Routeur factice : les écrans qui l'utilisent (flèche retour…) se montent sans l'application. */
const STUB_ROUTER = {
  bfcacheId: "test",
  back: () => undefined,
  forward: () => undefined,
  refresh: () => undefined,
  push: () => undefined,
  replace: () => undefined,
  prefetch: () => undefined,
};

/** Rendu d'un écran avec les mêmes fournisseurs que l'application. */
export function renderWithProviders(ui: ReactElement): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <NextIntlClientProvider locale="fr" messages={messages} timeZone="Africa/Conakry">
      <AppRouterContext.Provider value={STUB_ROUTER}>
        <QueryClientProvider client={client}>
          <ToastProvider>{ui}</ToastProvider>
        </QueryClientProvider>
      </AppRouterContext.Provider>
    </NextIntlClientProvider>,
  );
}
