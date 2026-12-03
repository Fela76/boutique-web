"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Button } from "@/components/ui/button";
import { isActive, MAIN_NAV, visibleItems } from "@/config/navigation";
import { useBoutiqueInfo } from "@/features/sales/api/useBoutiqueInfo";
import type { SessionUser } from "@/lib/auth/session-user";
import { cn } from "@/lib/utils";
import { BrandMark } from "./BrandMark";
import { useLogout } from "./use-logout";

const ON_DARK = "text-sidebar-foreground hover:bg-sidebar-foreground/10";

/** Menu latéral de l'ordinateur : 236 px, bleu nuit. */
export function Sidebar({ user }: { user: SessionUser }) {
  const t = useTranslations();
  const pathname = usePathname();
  const logout = useLogout();
  const boutique = useBoutiqueInfo();

  return (
    <aside className="sticky top-0 hidden h-dvh w-[236px] shrink-0 flex-col gap-4 overflow-y-auto bg-sidebar p-4 xl:flex">
      <div className="flex items-center gap-3">
        <BrandMark />
        <div className="min-w-0">
          <p className="text-lg font-extrabold leading-tight text-sidebar-foreground">
            {t("app.nom")}
          </p>
          {boutique !== undefined ? (
            <p className="truncate text-xs text-sidebar-foreground/80">{boutique.nom}</p>
          ) : null}
        </div>
      </div>
      {/* Pastille sur fond de carte : lisible sur le bleu nuit, en clair comme en sombre. */}
      <div className="self-start rounded-full bg-card">
        <ConnectionIndicator />
      </div>
      <nav aria-label={t("navigation.principale")}>
        <ul className="flex flex-col gap-1">
          {visibleItems(user, MAIN_NAV).map((item) => {
            const on = isActive(pathname, item.href);
            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "press flex min-h-11 items-center gap-3 rounded-[14px] px-3 text-[15px] transition-colors duration-200",
                    on
                      ? "bg-sidebar-active font-extrabold text-sidebar-active-foreground"
                      : "font-medium text-sidebar-foreground hover:bg-sidebar-foreground/10",
                  )}
                >
                  <item.icon className="size-5" aria-hidden />
                  {t(`menu.${item.label}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-auto flex flex-col gap-3 border-t border-sidebar-foreground/20 pt-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-accent-foreground"
          >
            {user.nom.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-sidebar-foreground">
              {user.nom}
            </p>
            <p className="text-xs text-sidebar-foreground/80">
              {t(`utilisateurs.roles.${user.role}`)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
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
      </div>
    </aside>
  );
}
