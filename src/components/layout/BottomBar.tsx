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
 * Barre du bas du téléphone : barre claire aux coins du haut arrondis, ombre
 * douce vers le haut, onglets à gauche et à droite, et le bouton rond jaune du
 * Scanner au centre, qui dépasse de la barre (il ouvre la fenêtre de scan).
 * L'onglet actif est souligné d'un trait jaune et écrit en gras.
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
          "press relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-center text-[11px] leading-tight transition-colors duration-200",
          on ? "font-extrabold text-primary" : "font-semibold text-muted-foreground",
        )}
      >
        {on ? (
          <span
            aria-hidden
            className="absolute -top-0.5 h-1 w-7 rounded-full bg-accent"
          />
        ) : null}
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
      className="fixed inset-x-0 bottom-0 z-40 flex items-end rounded-t-[28px] border-t border-border bg-card px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_24px_-12px_rgb(38_42_79/0.22)] md:hidden"
    >
      <div className="flex min-w-0 flex-1">{left.map(renderTab)}</div>
      {/* Le bouton Scanner dépasse de la barre ; un anneau de la couleur de la barre le détache. */}
      <div className="relative h-14 w-[84px] shrink-0">
        <button
          type="button"
          onClick={onScan}
          aria-label={t("navigation.scanner")}
          className="press absolute -top-8 left-1/2 flex size-[68px] -translate-x-1/2 flex-col items-center justify-center gap-0.5 rounded-full border-[5px] border-card bg-accent text-accent-foreground shadow-[0_8px_18px_-6px_rgb(38_42_79/0.45)] transition-colors hover:bg-accent-hover"
        >
          <ScanBarcode className="size-7" aria-hidden />
          <span aria-hidden className="text-[10px] font-extrabold leading-none">
            {t("navigation.scannerCourt")}
          </span>
        </button>
      </div>
      <div className="flex min-w-0 flex-1">{right.map(renderTab)}</div>
    </nav>
  );
}
