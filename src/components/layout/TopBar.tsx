"use client";

import { useQuery } from "@tanstack/react-query";
import { Bell, ChevronDown, LogOut, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import * as z from "zod";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { breadcrumbs } from "@/config/navigation";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { cn } from "@/lib/utils";
import { useLogout } from "./use-logout";

const summarySchema = z.object({ aVerifier: z.number() });

/**
 * Barre du haut (tablette et ordinateur), toujours visible : où l'on est, thème,
 * connexion, ventes à vérifier et compte.
 */
export function TopBar({ user }: { user: SessionUser }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-card px-4 xl:px-8">
      <Breadcrumbs showHome={can(user, "reports.read")} />
      <div className="flex shrink-0 items-center gap-1">
        <ThemeToggle />
        <ConnectionIndicator />
        {can(user, "anomalies.manage") ? <ToCheckBell /> : null}
        <AccountMenu user={user} />
      </div>
    </header>
  );
}

function Breadcrumbs({ showHome }: { showHome: boolean }) {
  const t = useTranslations();
  const pathname = usePathname();
  const crumbs = breadcrumbs(pathname);
  const all =
    showHome && pathname !== "/accueil"
      ? [{ label: "menu.accueil", href: "/accueil" }, ...crumbs]
      : crumbs;
  return (
    <nav aria-label={t("fil.titre")} className="min-w-0 flex-1">
      <ol className="flex items-center gap-2 overflow-hidden whitespace-nowrap text-sm">
        {all.map((crumb, i) => {
          const last = i === all.length - 1;
          return (
            <li
              key={crumb.href}
              className={cn(
                "flex items-center gap-2",
                last ? "min-w-0" : "max-xl:hidden",
              )}
            >
              {last ? (
                <span aria-current="page" className="truncate font-bold">
                  {t(crumb.label)}
                </span>
              ) : (
                <>
                  <Link
                    href={crumb.href}
                    className="text-muted-foreground hover:underline"
                  >
                    {t(crumb.label)}
                  </Link>
                  <span aria-hidden className="text-subtle">
                    /
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function ToCheckBell() {
  const t = useTranslations("accueil");
  const summary = useQuery({
    queryKey: keys.anomalies.summary(),
    queryFn: () => api.get("/anomalies/summary", summarySchema),
  });
  const count = summary.data?.aVerifier ?? 0;
  return (
    <Link
      href="/ventes/a-verifier"
      aria-label={t("notifications", { count })}
      className="press relative flex size-11 items-center justify-center rounded-full hover:bg-muted"
    >
      <Bell className="size-5" aria-hidden />
      {count > 0 ? (
        <span
          aria-hidden
          className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-background"
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}

const MENU_ITEM =
  "flex min-h-11 w-full items-center gap-3 rounded-field px-3 text-sm font-semibold hover:bg-muted";

function AccountMenu({ user }: { user: SessionUser }) {
  const t = useTranslations();
  const logout = useLogout();
  const pathname = usePathname();
  // Ouvert « sur une page » : changer de page le referme.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;

  return (
    <div
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpenOn(null);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpenOn(null);
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-label={t("entete.compte")}
        onClick={() => setOpenOn(open ? null : pathname)}
        className="press flex min-h-11 items-center gap-2 rounded-full px-1 hover:bg-muted xl:pr-3"
      >
        <span
          aria-hidden
          className="flex size-9 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-accent-foreground"
        >
          {user.nom.slice(0, 1).toUpperCase()}
        </span>
        <span className="max-w-[160px] truncate text-sm font-semibold max-xl:hidden">
          {user.nom}
        </span>
        <ChevronDown className="size-4 text-muted-foreground max-xl:hidden" aria-hidden />
      </button>
      {open ? (
        <div className="animate-modal absolute right-0 top-full mt-2 w-60 rounded-card border border-border bg-card p-2 shadow-modal">
          <div className="border-b border-border px-3 pb-2 pt-1">
            <p className="truncate font-bold">{user.nom}</p>
            <p className="text-sm text-muted-foreground">
              {t(`utilisateurs.roles.${user.role}`)}
            </p>
          </div>
          <Link href="/reglages" className={cn(MENU_ITEM, "mt-1")}>
            <SlidersHorizontal className="size-5" aria-hidden />
            {t("plus.mesReglages")}
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className={cn(MENU_ITEM, "text-destructive")}
          >
            <LogOut className="size-5" aria-hidden />
            {t("menu.deconnexion")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
