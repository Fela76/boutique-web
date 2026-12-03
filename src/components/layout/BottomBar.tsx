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
 * Barre du bas du téléphone : deux onglets, le bouton rond jaune du Scanner au
 * centre (il ouvre la fenêtre de scan), puis les autres onglets. L'onglet
 * actif est une pastille jaune.
 */
export function BottomBar({ user, onScan }: { user: NavUser; onScan: () => void }) {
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
        className="press flex min-h-14 flex-1 items-center justify-center px-0.5"
      >
        <span
          className={cn(
            "flex w-full flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 text-[11px] leading-tight transition-colors duration-200",
            on
              ? "bg-sidebar-active font-extrabold text-sidebar-active-foreground"
              : "font-semibold text-sidebar-foreground",
          )}
        >
          <tab.icon className="size-[22px]" aria-hidden />
          {t(`menu.${tab.label}`)}
        </span>
      </Link>
    );
  }

  return (
    <nav
      aria-label={t("navigation.principale")}
      className="fixed inset-x-0 bottom-0 z-40 flex items-end rounded-t-[26px] bg-sidebar px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
    >
      {left.map(renderTab)}
      <button
        type="button"
        onClick={onScan}
        className="press -mt-7 mb-1.5 flex size-16 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-modal transition-colors hover:bg-accent-hover"
      >
        <ScanBarcode className="size-7" aria-hidden />
        <span className="sr-only">{t("navigation.scanner")}</span>
      </button>
      {right.map(renderTab)}
    </nav>
  );
}
