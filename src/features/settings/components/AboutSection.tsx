"use client";

import { ChevronRight, Download, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { FormSection } from "@/components/shared/FormSection";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { Button } from "@/components/ui/button";
import { APP_NAME, APP_VERSION } from "@/lib/app-info";
import { usePendingOperations } from "@/lib/offline/use-pending-operations";
import { useInstallApp } from "@/lib/pwa/install-app";
import { useUpdateAvailable } from "@/lib/pwa/update-available";
import { SectionFrame } from "./SectionFrame";

/** À propos (tous) : version, synchronisation, mise à jour, assistance, déconnexion (toujours visible). */
export function AboutSection() {
  const t = useTranslations("reglages.apropos");
  const ts = useTranslations("reglages");
  const update = useUpdateAvailable();
  const app = useInstallApp();
  const pending = usePendingOperations();
  const blocked = pending > 0;
  return (
    <SectionFrame section="apropos" title={ts("sections.apropos")}>
      <FormSection title={t("application")}>
        <p className="flex justify-between gap-3">
          <span className="text-muted-foreground">{t("version")}</span>
          <span className="font-semibold tabular-nums">
            {APP_NAME} {APP_VERSION}
          </span>
        </p>
        <Link
          href="/synchronisation"
          className="press flex min-h-12 items-center gap-3 border-t border-border pt-3"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{t("synchro")}</span>
            <span className="block text-sm text-muted-foreground">
              {t("synchroAide")}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-subtle" aria-hidden />
        </Link>
      </FormSection>
      <FormSection title={t("installer.titre")}>
        {app.state === "installed" ? (
          <p className="text-muted-foreground">{t("installer.dejaInstallee")}</p>
        ) : (
          <>
            <p className="text-muted-foreground">
              {app.state === "prompt"
                ? t("installer.aide")
                : app.state === "ios"
                  ? t("installer.ios")
                  : t("installer.autre")}
            </p>
            {app.state === "prompt" ? (
              <Button type="button" size="lg" onClick={() => void app.install()}>
                <Download className="size-5" aria-hidden />
                {t("installer.bouton")}
              </Button>
            ) : null}
          </>
        )}
      </FormSection>
      <FormSection title={t("miseAJour")}>
        {update.available ? (
          <>
            <p>{blocked ? t("attendre", { nombre: pending }) : t("disponible")}</p>
            <Button type="button" size="lg" disabled={blocked} onClick={update.apply}>
              <RefreshCw className="size-5" aria-hidden />
              {t("recharger")}
            </Button>
          </>
        ) : (
          <p className="text-muted-foreground">{t("aJour")}</p>
        )}
      </FormSection>
      <FormSection title={t("assistance")}>
        <p className="text-muted-foreground">{t("assistanceTexte")}</p>
      </FormSection>
      <LogoutButton tinted />
    </SectionFrame>
  );
}
