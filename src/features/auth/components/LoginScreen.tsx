"use client";

import { CloudOff, Store, Wifi } from "lucide-react";
import { useTranslations } from "next-intl";
import { BoutiqueLogo } from "@/components/layout/BoutiqueLogo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { useBoutiqueBrand } from "@/lib/brand/boutique-brand";
import { useOnlineStatus } from "@/lib/offline/use-online-status";
import { cn } from "@/lib/utils";
import { LoginForm } from "./LoginForm";
import { LoginIllustration } from "./LoginIllustration";

function NetworkBadge({ online }: { online: boolean }) {
  const t = useTranslations();
  return (
    <span
      role="status"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
        online ? "bg-success-muted text-success" : "bg-warning-muted text-warning",
      )}
    >
      {online ? (
        <Wifi className="size-3.5" aria-hidden />
      ) : (
        <CloudOff className="size-3.5" aria-hidden />
      )}
      {online ? t("connexionReseau.enLigne") : t("connexionReseau.horsLigne")}
    </span>
  );
}

/** Logo de la boutique (connue sur cet appareil) ou icône par défaut. */
function Emblem({
  logoUrl,
  className,
}: {
  logoUrl: string | null | undefined;
  className: string;
}) {
  if (logoUrl !== null && logoUrl !== undefined && logoUrl !== "") {
    return (
      <BoutiqueLogo logoUrl={logoUrl} className={cn("bg-card shadow-modal", className)} />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "flex items-center justify-center rounded-card bg-accent text-accent-foreground shadow-modal",
        className,
      )}
    >
      <Store className="size-1/2" />
    </span>
  );
}

export function LoginScreen({
  expired = false,
  disabled = false,
  deviceRevoked = false,
  passwordChanged = false,
}: {
  expired?: boolean;
  /** Déconnecté parce que l'administrateur a désactivé le compte. */
  disabled?: boolean;
  deviceRevoked?: boolean;
  /** Arrive de la réinitialisation par e-mail : le mot de passe vient de changer. */
  passwordChanged?: boolean;
}) {
  const t = useTranslations();
  const online = useOnlineStatus();
  const brand = useBoutiqueBrand();
  const name = brand?.nom ?? t("connexion.bienvenue");

  return (
    // Une seule arborescence, deux mises en page. Téléphone : héros bleu nuit puis formulaire.
    // Tablette et ordinateur : à gauche la boutique et son dessin, à droite le panneau bleu nuit
    // dont le bord ondule sur la partie claire.
    <main className="animate-screen relative flex min-h-dvh flex-col bg-card md:flex-row">
      <ThemeToggle className="absolute right-4 top-4 z-20 border border-white/25 bg-white/15 text-white hover:bg-white/25 md:right-6 md:top-6" />

      <section className="relative flex flex-col max-md:hero-surface max-md:hero-flat max-md:min-h-[52dvh] max-md:items-center max-md:justify-center max-md:px-6 max-md:pb-24 max-md:pt-16 max-md:text-center md:w-[46%] md:min-w-0 md:justify-between md:overflow-hidden md:p-8 lg:p-12">
        <div className="relative flex flex-col items-center gap-3 md:flex-row md:text-left">
          <Emblem logoUrl={brand?.logoUrl} className="size-20 shrink-0 md:size-12" />
          <div className="min-w-0">
            <h1 className="text-[36px] font-extrabold leading-none tracking-[-0.03em] text-white md:truncate md:text-xl md:leading-tight md:tracking-normal md:text-foreground">
              {name}
            </h1>
            <p className="mt-3 text-base font-medium text-sidebar-foreground md:mt-0 md:truncate md:text-sm md:text-muted-foreground">
              {t("connexion.accroche")}
            </p>
          </div>
        </div>
        <LoginIllustration className="mx-auto my-6 hidden h-auto w-full max-w-[460px] md:block lg:max-w-[480px]" />
        <div className="relative mt-3 md:mt-0">
          <NetworkBadge online={online} />
        </div>
        {/* Vague de séparation (téléphone). */}
        <svg
          aria-hidden
          viewBox="0 0 400 40"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-10 w-full text-card md:hidden"
        >
          <path
            d="M0 22 C 80 0, 160 40, 240 22 S 360 4, 400 18 V40 H0 Z"
            fill="currentColor"
          />
        </svg>
      </section>

      <section className="relative z-10 flex flex-1 justify-center px-4 pb-10 md:items-center md:bg-sidebar md:px-8 md:py-12 lg:px-16">
        {/* Bord ondulé du panneau bleu nuit (tablette et ordinateur). */}
        <svg
          aria-hidden
          viewBox="0 0 100 800"
          preserveAspectRatio="none"
          className="absolute inset-y-0 left-0 hidden h-full w-16 -translate-x-[calc(100%-1px)] fill-sidebar md:block lg:w-28"
        >
          <path d="M0 0C55 120-10 230 35 340S70 560 25 660 30 760 0 800H100V0Z" />
        </svg>
        <div className="w-full max-w-[420px] md:max-w-[400px]">
          <h2 className="text-sm text-muted-foreground md:text-[34px] md:font-extrabold md:leading-tight md:tracking-[-0.02em] md:text-white">
            {t("connexion.titre")}
          </h2>
          <p className="mb-6 mt-1 hidden text-sm text-sidebar-foreground md:block">
            {t("connexion.accroche")}
          </p>
          <div className="mt-4 md:mt-0">
            <LoginForm
              expired={expired}
              disabled={disabled}
              deviceRevoked={deviceRevoked}
              passwordChanged={passwordChanged}
            />
          </div>
          <p className="mt-4 text-center text-sm text-muted-foreground md:mt-6 md:text-sidebar-foreground">
            {t("connexion.noteHorsLigne")}
          </p>
        </div>
      </section>
    </main>
  );
}
