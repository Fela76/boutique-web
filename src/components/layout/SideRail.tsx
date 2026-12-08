"use client";

import { ChevronsRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { activeHref, MAIN_NAV, visibleItems, type NavUser } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { BrandMark } from "./BrandMark";
import { StockBadge } from "./StockBadge";
import { useStockAlerts } from "./use-stock-alerts";

/**
 * Rail de 92 px (tablette, ou menu réduit sur ordinateur) : logo et pied fixes ;
 * au milieu, icône et libellé court, qui seuls défilent.
 */
export function SideRail({
  user,
  onExpand,
  className,
}: {
  user: NavUser;
  onExpand: () => void;
  className?: string;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const alerts = useStockAlerts(user);
  const items = visibleItems(user, MAIN_NAV);
  const current = activeHref(
    pathname,
    items.map((item) => item.href),
  );

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh w-[92px] shrink-0 flex-col bg-sidebar",
        className,
      )}
    >
      <div className="flex h-16 shrink-0 items-center justify-center border-b border-sidebar-foreground/15">
        <BrandMark />
      </div>
      <nav
        aria-label={t("navigation.principale")}
        className="min-h-0 flex-1 overflow-y-auto px-2 py-3 [scrollbar-width:none]"
      >
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const on = item.href === current;
            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  aria-label={
                    item.label === "stock" && alerts > 0
                      ? `${t("menu.stock")}, ${t("navigation.aCommander", { count: alerts })}`
                      : t(`menu.${item.label}`)
                  }
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "press relative flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-field px-1 text-center text-[10.5px] leading-tight transition-colors duration-200",
                    on
                      ? "bg-sidebar-active font-extrabold text-sidebar-active-foreground"
                      : "font-semibold text-sidebar-foreground hover:bg-sidebar-foreground/10",
                  )}
                >
                  <item.icon className="size-[22px]" aria-hidden />
                  {t(`menuCourt.${item.label}`)}
                  {item.label === "stock" ? (
                    <StockBadge count={alerts} className="absolute right-2 top-1" />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="flex shrink-0 justify-center border-t border-sidebar-foreground/15 p-2">
        <button
          type="button"
          onClick={onExpand}
          className="press flex size-11 items-center justify-center rounded-field text-sidebar-foreground hover:bg-sidebar-foreground/10"
        >
          <ChevronsRight className="size-5" aria-hidden />
          <span className="sr-only">{t("navigation.agrandir")}</span>
        </button>
      </div>
    </aside>
  );
}
