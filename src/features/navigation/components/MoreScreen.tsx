"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { MORE_TILES, visibleItems } from "@/config/navigation";
import { useCurrentUser } from "@/lib/auth/use-current-user";

/** Initiales pour l'avatar : « Fodé Camara » → « FC ». */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word !== "")
    .slice(0, 2)
    .map((word) => word.slice(0, 1).toUpperCase())
    .join("");
}

/** Écran « Plus » du téléphone : le profil, puis tous les modules que la barre du bas ne montre pas. */
export function MoreScreen() {
  const t = useTranslations();
  const { data: user } = useCurrentUser();
  const tiles = user === undefined ? [] : visibleItems(user, MORE_TILES);

  return (
    <>
      <ScreenHeader title={t("menu.plus")} action={<ConnectionIndicator />} />
      <div className="flex flex-col gap-3">
        {user !== undefined ? (
          <Link
            href="/reglages"
            className="press flex items-center gap-3.5 rounded-card bg-card p-4 shadow-card"
          >
            <span
              aria-hidden
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground"
            >
              {initials(user.nom)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-lg font-semibold">{user.nom}</span>
              <span className="block truncate text-sm text-muted-foreground">
                {t(`utilisateurs.roles.${user.role}`)}
              </span>
            </span>
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            <span className="sr-only">{t("menu.reglages")}</span>
          </Link>
        ) : null}
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {tiles.map((tile) => (
            <li key={tile.href}>
              <Link
                href={tile.href}
                className="press flex min-h-[116px] flex-col items-start justify-between gap-3 rounded-card bg-card p-4 text-left text-[15px] font-semibold shadow-card"
              >
                <span className="flex size-11 items-center justify-center rounded-[14px] bg-muted text-primary">
                  <tile.icon className="size-5" aria-hidden />
                </span>
                {t(`menu.${tile.label}`)}
              </Link>
            </li>
          ))}
        </ul>
        <LogoutButton />
      </div>
    </>
  );
}
