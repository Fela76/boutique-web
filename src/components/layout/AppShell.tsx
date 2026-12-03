"use client";

import { LogOut } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useSyncRuntime } from "@/lib/offline/use-sync-runtime";
import { cn } from "@/lib/utils";
import { BottomBar } from "./BottomBar";
import { Sidebar } from "./Sidebar";
import { SideRail } from "./SideRail";
import { useLogout } from "./use-logout";

const CHANGE_PASSWORD_PATH = "/changer-mot-de-passe";
/** L'Accueil prend toute la largeur sur ordinateur ; les autres écrans restent en colonne. */
const FULL_WIDTH_PATHS = ["/accueil"];

/**
 * Cadre des écrans connectés, une seule application sur trois largeurs :
 * barre du bas (téléphone), rail de 92 px (tablette), menu latéral de 236 px
 * (ordinateur). Le menu est filtré par rôle et permissions.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const logout = useLogout();
  const { data: user } = useCurrentUser();
  // Envoi des opérations et copie du catalogue (SYN-03, SYN-06), dès que la session est utilisable.
  useSyncRuntime(user !== undefined && !user.mustChangePassword);

  // Mot de passe provisoire : tout le reste est bloqué par l'API.
  useEffect(() => {
    if (user?.mustChangePassword === true && pathname !== CHANGE_PASSWORD_PATH) {
      router.replace(CHANGE_PASSWORD_PATH);
    }
  }, [user, pathname, router]);

  const fullWidth = FULL_WIDTH_PATHS.includes(pathname);

  return (
    <div className="flex min-h-dvh">
      {user !== undefined ? <SideRail user={user} /> : null}
      {user !== undefined ? <Sidebar user={user} /> : null}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 xl:hidden">
          <span className="text-lg font-semibold">{t("app.nom")}</span>
          <div className="flex items-center gap-2">
            <ConnectionIndicator />
            <span className="flex items-center gap-1 md:hidden">
              <ThemeToggle />
              <Button variant="ghost" size="icon" onClick={() => void logout()}>
                <LogOut className="size-5" aria-hidden />
                <span className="sr-only">{t("menu.deconnexion")}</span>
              </Button>
            </span>
          </div>
        </header>
        <main
          className={cn(
            "mx-auto w-full flex-1 p-4 pb-28 md:max-w-[760px] md:pb-6 xl:max-w-[820px]",
            fullWidth && "xl:max-w-none",
          )}
        >
          {children}
        </main>
      </div>
      {user !== undefined ? <BottomBar user={user} /> : null}
    </div>
  );
}
