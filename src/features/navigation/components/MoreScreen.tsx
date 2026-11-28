"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { MORE_TILES, visibleItems } from "@/config/navigation";
import { useCurrentUser } from "@/lib/auth/use-current-user";

/** Écran « Plus » du téléphone : tous les modules que la barre du bas ne montre pas. */
export function MoreScreen() {
  const t = useTranslations();
  const { data: user } = useCurrentUser();
  const tiles = user === undefined ? [] : visibleItems(user, MORE_TILES);

  return (
    <>
      <ScreenHeader title={t("menu.plus")} />
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {tiles.map((tile) => (
          <li key={tile.href}>
            <Link
              href={tile.href}
              className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-card border border-border bg-card p-3 text-center text-sm font-semibold shadow-sm"
            >
              <tile.icon className="size-6 text-primary" aria-hidden />
              {t(`menu.${tile.label}`)}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
