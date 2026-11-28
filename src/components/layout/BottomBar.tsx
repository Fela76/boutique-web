"use client";

import { ScanBarcode } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  isActive,
  MORE_TILES,
  phoneTabs,
  type NavItem,
  type NavUser,
} from "@/config/navigation";
import { cn } from "@/lib/utils";

/**
 * Barre du bas du téléphone : deux onglets, le bouton rond de scan au centre,
 * puis les autres onglets. Le scan ouvre l'écran de vente (étape 3).
 */
export function BottomBar({ user }: { user: NavUser }) {
  const t = useTranslations();
  const pathname = usePathname();
  const { left, right } = phoneTabs(user);
  const directHrefs = [...left, ...right].map((tab) => tab.href);

  function active(tab: NavItem): boolean {
    if (tab.label !== "plus") return isActive(pathname, tab.href);
    // « Plus » reste allumé sur les modules qu'il contient.
    return (
      isActive(pathname, tab.href) ||
      MORE_TILES.some(
        (tile) => !directHrefs.includes(tile.href) && isActive(pathname, tile.href),
      )
    );
  }

  function renderTab(tab: NavItem) {
    const on = active(tab);
    return (
      <Link
        key={tab.label}
        href={tab.href}
        aria-current={on ? "page" : undefined}
        className={cn(
          "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs",
          on ? "font-bold text-sidebar-active" : "font-semibold text-sidebar-foreground",
        )}
      >
        <tab.icon className="size-[22px]" aria-hidden />
        {t(`menu.${tab.label}`)}
      </Link>
    );
  }

  return (
    <nav
      aria-label={t("navigation.principale")}
      className="fixed inset-x-0 bottom-0 z-40 flex items-end bg-sidebar px-2 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {left.map(renderTab)}
      <Link
        href="/vente"
        className="-mt-5 mb-2 flex size-14 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg"
      >
        <ScanBarcode className="size-7" aria-hidden />
        <span className="sr-only">{t("navigation.scanner")}</span>
      </Link>
      {right.map(renderTab)}
    </nav>
  );
}
