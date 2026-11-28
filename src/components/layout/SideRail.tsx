"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Button } from "@/components/ui/button";
import { isActive, MAIN_NAV, visibleItems, type NavUser } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { useLogout } from "./use-logout";

const ON_DARK = "text-sidebar-foreground hover:bg-sidebar-foreground/10";

/** Rail de la tablette : 92 px, icône et libellé court dessous. */
export function SideRail({ user }: { user: NavUser }) {
  const t = useTranslations();
  const pathname = usePathname();
  const logout = useLogout();

  return (
    <aside className="sticky top-0 hidden h-dvh w-[92px] shrink-0 flex-col items-center gap-1 overflow-y-auto bg-sidebar px-2 py-3 md:flex xl:hidden">
      <nav aria-label={t("navigation.principale")} className="w-full">
        <ul className="flex flex-col gap-1">
          {visibleItems(user, MAIN_NAV).map((item) => {
            const on = isActive(pathname, item.href);
            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-md px-1 text-center text-xs leading-tight",
                    on
                      ? "bg-sidebar-foreground/10 font-bold text-sidebar-active"
                      : "font-semibold text-sidebar-foreground",
                  )}
                >
                  <item.icon className="size-[22px]" aria-hidden />
                  {t(`menu.${item.label}`)}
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
