"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Button } from "@/components/ui/button";
import { isActive, MAIN_NAV, visibleItems, type NavUser } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { BrandMark } from "./BrandMark";
import { useLogout } from "./use-logout";

const ON_DARK = "text-sidebar-foreground hover:bg-sidebar-foreground/10";

/** Rail de la tablette : 92 px, logo, pastille réseau, icône et libellé court dessous. */
export function SideRail({ user }: { user: NavUser }) {
  const t = useTranslations();
  const pathname = usePathname();
  const logout = useLogout();

  return (
    <aside className="sticky top-0 hidden h-dvh w-[92px] shrink-0 flex-col items-center gap-2 overflow-y-auto bg-sidebar px-2 py-3 md:flex xl:hidden">
      <BrandMark />
      <div className="rounded-full bg-card [&_a]:min-h-0">
        <ConnectionIndicator compact />
      </div>
      <nav aria-label={t("navigation.principale")} className="mt-1 w-full">
        <ul className="flex flex-col gap-1">
          {visibleItems(user, MAIN_NAV).map((item) => {
            const on = isActive(pathname, item.href);
            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  aria-label={t(`menu.${item.label}`)}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "press flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-[14px] px-1 text-center text-[10.5px] leading-tight transition-colors duration-200",
                    on
                      ? "bg-sidebar-active font-extrabold text-sidebar-active-foreground"
                      : "font-semibold text-sidebar-foreground hover:bg-sidebar-foreground/10",
                  )}
                >
                  <item.icon className="size-[22px]" aria-hidden />
                  {t(`menuCourt.${item.label}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-auto flex flex-col items-center gap-1 pt-2">
        <ThemeToggle className={ON_DARK} />
        <Button
          variant="ghost"
          size="icon"
          className={ON_DARK}
          onClick={() => void logout()}
        >
          <LogOut className="size-5" aria-hidden />
          <span className="sr-only">{t("menu.deconnexion")}</span>
        </Button>
      </div>
    </aside>
  );
}
