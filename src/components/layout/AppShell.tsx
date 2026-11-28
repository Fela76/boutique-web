"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { Button } from "@/components/ui/button";
import { NAVIGATION } from "@/config/navigation";
import { api } from "@/lib/api/client";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { cn } from "@/lib/utils";

const CHANGE_PASSWORD_PATH = "/changer-mot-de-passe";

/**
 * Cadre des écrans connectés : en-tête, menu filtré par permissions (barre en
 * bas sur téléphone, colonne à gauche sur ordinateur), état de connexion.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const { data: user } = useCurrentUser();

  // Mot de passe provisoire : tout le reste est bloqué par l'API.
  useEffect(() => {
    if (user?.mustChangePassword === true && pathname !== CHANGE_PASSWORD_PATH) {
      router.replace(CHANGE_PASSWORD_PATH);
    }
  }, [user, pathname, router]);

  const items = NAVIGATION.filter((item) => can(user, item.permission));

  async function logout(): Promise<void> {
    await api.postNoContent("/logout").catch(() => undefined);
    router.replace("/connexion");
  }

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <nav
        aria-label="Menu principal"
        className="order-last border-t border-border bg-background md:order-first md:w-56 md:border-t-0 md:border-r"
      >
        <ul className="flex justify-around md:flex-col md:gap-1 md:p-3">
          {items.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 rounded-md px-3 text-sm md:flex-row md:justify-start md:text-base",
                  pathname.startsWith(href)
                    ? "text-primary font-semibold"
                    : "text-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {t(`menu.${label}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <span className="text-lg font-semibold">{t("app.nom")}</span>
          <div className="flex items-center gap-2">
            <ConnectionIndicator />
            <Button variant="ghost" size="icon" onClick={() => void logout()}>
              <LogOut className="size-5" aria-hidden />
              <span className="sr-only">{t("menu.deconnexion")}</span>
            </Button>
          </div>
        </header>
        <main className="flex-1 p-4">{children}</main>
      </div>
    </div>
  );
}
