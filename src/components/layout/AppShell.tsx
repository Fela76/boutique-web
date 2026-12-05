"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { FloatingScanButton } from "@/components/shared/FloatingScanButton";
import { isFormPath, showsFloatingScan } from "@/config/navigation";
import { ScanSheet } from "@/features/products/components/ScanSheet";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useSyncRuntime } from "@/lib/offline/use-sync-runtime";
import { cn } from "@/lib/utils";
import { BottomBar } from "./BottomBar";
import { Sidebar } from "./Sidebar";
import { SideRail } from "./SideRail";

const CHANGE_PASSWORD_PATH = "/changer-mot-de-passe";
/** L'Accueil gère lui-même ses marges et son en-tête : plein cadre. */
const FULL_BLEED_PATHS = ["/accueil"];
/** Vendre gère lui-même sa colonne de droite : le contenu prend toute la largeur. */
const WIDE_PATHS = ["/vente"];
/** Écrans complets : pas de barre du bas ni de bandeau sur téléphone (la page a sa propre barre d'action). */
const FOCUS_PATHS = ["/vente/encaisser"];

/**
 * Cadre des écrans connectés, une seule application sur trois largeurs :
 * barre du bas (téléphone), rail de 92 px (tablette), menu latéral de 236 px
 * (ordinateur). Le menu est filtré par rôle et permissions.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: user } = useCurrentUser();
  // Envoi des opérations et copie du catalogue (SYN-03, SYN-06), dès que la session est utilisable.
  useSyncRuntime(user !== undefined && !user.mustChangePassword);

  // Mot de passe provisoire : tout le reste est bloqué par l'API.
  useEffect(() => {
    if (user?.mustChangePassword === true && pathname !== CHANGE_PASSWORD_PATH) {
      router.replace(CHANGE_PASSWORD_PATH);
    }
  }, [user, pathname, router]);

  const [scanOpen, setScanOpen] = useState(false);
  const fullBleed = FULL_BLEED_PATHS.includes(pathname);
  const wide = WIDE_PATHS.includes(pathname);
  const focus = FOCUS_PATHS.includes(pathname) || isFormPath(pathname);

  return (
    <div className="flex min-h-dvh">
      {user !== undefined ? <SideRail user={user} /> : null}
      {user !== undefined ? <Sidebar user={user} /> : null}
      <div className="flex min-w-0 flex-1 flex-col">
        <main
          className={cn(
            "animate-screen mx-auto w-full flex-1 p-4 pb-28 md:max-w-[760px] md:px-10 md:pb-24 md:pt-10 xl:max-w-[1040px] xl:px-10 xl:py-8",
            fullBleed &&
              "max-w-none p-0 pb-0 md:max-w-none md:p-0 md:pb-0 xl:max-w-none xl:p-0",
            wide && "md:max-w-none xl:max-w-none",
          )}
        >
          {children}
        </main>
      </div>
      {user !== undefined && !focus ? (
        <BottomBar user={user} onScan={() => setScanOpen(true)} />
      ) : null}
      {user !== undefined && showsFloatingScan(pathname) ? (
        <FloatingScanButton
          onClick={() => setScanOpen(true)}
          className={cn(
            "max-md:hidden",
            // Sur Vendre, le bouton se place à gauche du panier fixe.
            wide &&
              "md:right-[calc(clamp(280px,(100vw-92px)*0.34,380px)+24px)] xl:right-[calc(clamp(280px,(100vw-236px)*0.34,380px)+24px)]",
          )}
        />
      ) : null}
      <ScanSheet open={scanOpen} onClose={() => setScanOpen(false)} />
    </div>
  );
}
