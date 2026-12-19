"use client";

import {
  ChevronDown,
  ChevronsLeft,
  Package,
  ReceiptText,
  SlidersHorizontal,
  Truck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  activeHref,
  sideNav,
  type NavItem,
  type NavUser,
  type SideGroup,
} from "@/config/navigation";
import { useBoutiqueInfo } from "@/features/sales/api/useBoutiqueInfo";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/app-info";
import { BoutiqueLogo } from "./BoutiqueLogo";
import { StockBadge } from "./StockBadge";
import { useStockAlerts } from "./use-stock-alerts";

const GROUP_ICONS: Record<SideGroup["title"], LucideIcon> = {
  ventes: ReceiptText,
  stock: Package,
  achats: Truck,
  gestion: SlidersHorizontal,
};

/**
 * Menu latéral (ordinateur, ou tiroir sur tablette) : en-tête et pied fixes ; au
 * milieu, les entrées rangées en familles qu'on replie, qui seules défilent.
 */
export function Sidebar({
  user,
  onCollapse,
  className,
}: {
  user: NavUser;
  onCollapse: () => void;
  className?: string;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const boutique = useBoutiqueInfo();
  const alerts = useStockAlerts(user);
  const { top, groups } = sideNav(user);
  const current = activeHref(
    pathname,
    [...top, ...groups.flatMap((group) => group.items)].map((item) => item.href),
  );
  const [closed, setClosed] = useState<readonly SideGroup["title"][]>([]);

  function link(item: NavItem) {
    const on = item.href === current;
    return (
      <li key={item.label}>
        <Link
          href={item.href}
          aria-current={on ? "page" : undefined}
          className={cn(
            "press flex min-h-11 items-center gap-3 rounded-field px-3 text-sm transition-colors duration-200",
            on
              ? "bg-sidebar-active font-extrabold text-sidebar-active-foreground"
              : "font-semibold text-sidebar-foreground hover:bg-sidebar-foreground/10",
          )}
        >
          <item.icon className="size-5 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">
            {item.label === "historique"
              ? t("navigation.historiqueCourt")
              : t(`menu.${item.label}`)}
          </span>
          {item.label === "stock" ? <StockBadge count={alerts} /> : null}
        </Link>
      </li>
    );
  }

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col bg-sidebar",
        className,
      )}
    >
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-foreground/15 px-4">
        <BoutiqueLogo logoUrl={boutique?.logoUrl} />
        <div className="min-w-0">
          <p className="text-lg font-extrabold leading-tight text-sidebar-foreground">
            {APP_NAME}
          </p>
          {boutique !== undefined ? (
            <p className="truncate text-xs text-sidebar-foreground/80">{boutique.nom}</p>
          ) : null}
        </div>
      </div>

      <nav
        aria-label={t("navigation.principale")}
        className="scrollbar-on-navy min-h-0 flex-1 overflow-y-auto px-3 py-3"
      >
        <ul className="flex flex-col gap-1">{top.map(link)}</ul>
        {groups.map((group) => {
          const Icon = GROUP_ICONS[group.title];
          const open = !closed.includes(group.title);
          return (
            <div key={group.title} className="mt-2">
              <button
                type="button"
                aria-expanded={open}
                onClick={() =>
                  setClosed((list) =>
                    open
                      ? [...list, group.title]
                      : list.filter((title) => title !== group.title),
                  )
                }
                className="flex min-h-11 w-full items-center gap-3 rounded-field px-3 text-left text-sm font-bold text-sidebar-foreground/70 hover:bg-sidebar-foreground/10"
              >
                <Icon className="size-5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  {t(`plus.groupes.${group.title}`)}
                </span>
                {!open && group.title === "stock" ? <StockBadge count={alerts} /> : null}
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 transition-transform duration-200",
                    !open && "-rotate-90",
                  )}
                  aria-hidden
                />
              </button>
              {open ? (
                <ul className="ml-[22px] flex flex-col gap-1 border-l border-sidebar-foreground/15 pl-2">
                  {group.items.map(link)}
                </ul>
              ) : null}
            </div>
          );
        })}
      </nav>

      <div className="flex shrink-0 justify-end border-t border-sidebar-foreground/15 p-2">
        <button
          type="button"
          onClick={onCollapse}
          className="press flex size-11 items-center justify-center rounded-field text-sidebar-foreground hover:bg-sidebar-foreground/10"
        >
          <ChevronsLeft className="size-5" aria-hidden />
          <span className="sr-only">{t("navigation.reduire")}</span>
        </button>
      </div>
    </aside>
  );
}
