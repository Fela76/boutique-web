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
 * Barre du bas du téléphone : fond bleu nuit arrondi, onglets à gauche et à
 * droite, et le bouton rond jaune du Scanner au centre, posé dans une encoche
 * (il ouvre la fenêtre de scan). L'onglet actif est en jaune.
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
        className={cn(
          "press flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-center text-[10px] leading-tight transition-colors duration-200",
          on ? "font-extrabold text-accent" : "font-semibold text-sidebar-foreground",
        )}
      >
        <tab.icon className="size-6 shrink-0" aria-hidden />
        <span className="max-w-full break-words min-[360px]:whitespace-nowrap">
          {t(`menu.${tab.label}`)}
        </span>
      </Link>
    );
  }

  return (
    <nav
      aria-label={t("navigation.principale")}
      className="fixed inset-x-0 bottom-0 z-40 flex items-end rounded-t-[32px] bg-sidebar px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
    >
      <div className="flex min-w-0 flex-1">{left.map(renderTab)}</div>
      {/* Le bouton Scanner dans une encoche : un disque de la couleur du fond. */}
      <div className="relative h-14 w-[84px] shrink-0">
        <span
          aria-hidden
          className="absolute -top-11 left-1/2 size-[84px] -translate-x-1/2 rounded-full bg-background"
        />
        <button
          type="button"
          onClick={onScan}
          className="press absolute -top-9 left-1/2 flex size-[68px] -translate-x-1/2 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-card transition-colors hover:bg-accent-hover"
        >
          <ScanBarcode className="size-8" aria-hidden />
          <span className="sr-only">{t("navigation.scanner")}</span>
        </button>
      </div>
      <div className="flex min-w-0 flex-1">{right.map(renderTab)}</div>
    </nav>
  );
}
