"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { cn } from "@/lib/utils";
import { SettingsList } from "./SettingsList";

/**
 * Réglages : sur téléphone, la liste des sections puis un écran par section ; sur tablette et
 * ordinateur, deux colonnes (la liste à gauche, la section à droite) sans changer de page.
 */
export function SettingsShell({ children }: { children: ReactNode }) {
  const t = useTranslations("reglages");
  const onList = usePathname() === "/reglages";
  return (
    <>
      <div className={cn(!onList && "hidden md:block")}>
        <ScreenHeader title={t("titre")} backHref="/plus" />
      </div>
      <div className="md:grid md:grid-cols-[minmax(240px,300px)_minmax(0,1fr)] md:items-start md:gap-6">
        <div className={cn("flex flex-col gap-3.5", !onList && "hidden md:flex")}>
          <SettingsList />
          <div className="md:hidden">
            <LogoutButton tinted />
          </div>
        </div>
        <div className={cn("min-w-0", onList && "hidden md:block")}>{children}</div>
      </div>
    </>
  );
}
