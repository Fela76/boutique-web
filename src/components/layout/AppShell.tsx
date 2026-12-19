"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { FloatingScanButton } from "@/components/shared/FloatingScanButton";
import { isFormPath, showsFloatingScan } from "@/config/navigation";
import { ScanSheet } from "@/features/products/components/ScanSheet";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useSidebarCollapsed } from "@/lib/layout/use-sidebar-collapsed";
import { useReadWarmup } from "@/lib/offline/read-warmup";
import { useRefreshWhenSent } from "@/lib/offline/use-refresh-when-sent";
import { useOfflineWarmup } from "@/lib/offline/use-offline-warmup";
import { useSyncRuntime } from "@/lib/offline/use-sync-runtime";
import { CHANGE_PASSWORD_PATH } from "@/lib/navigation/redirects";
import { cn } from "@/lib/utils";
import { AccountWatch } from "./AccountWatch";
import { BottomBar } from "./BottomBar";
import { ConnectionToast } from "./ConnectionToast";
import { Sidebar } from "./Sidebar";
import { SideRail } from "./SideRail";
import { TopBar } from "./TopBar";

/** L'Accueil gère lui-même ses marges et son en-tête : plein cadre. */
const FULL_BLEED_PATHS = ["/accueil"];
/** Vendre gère lui-même sa colonne de droite : le contenu prend toute la largeur. */
const WIDE_PATHS = ["/vente"];
/** Écrans complets : pas de barre du bas ni de bandeau sur téléphone (la page a sa propre barre d'action). */
const FOCUS_PATHS = ["/vente/encaisser"];

/**
 * Cadre des écrans connectés, une seule application sur trois largeurs :
 * barre du bas (téléphone), rail de 92 px (tablette), menu latéral de 260 px
 * (ordinateur), avec une barre du haut dès la tablette. Le menu suit le rôle.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: user } = useCurrentUser();
  // Envoi des opérations et copie du catalogue (SYN-03, SYN-06), dès que la session est utilisable.
  useSyncRuntime(user !== undefined && !user.mustChangePassword);
  // Toutes les pages sont gardées sur l'appareil, pour s'ouvrir sans réseau.
  useOfflineWarmup(user !== undefined && !user.mustChangePassword);

  // Les données des écrans de gestion aussi, pour les lire sans réseau.
  useReadWarmup(user);
  useRefreshWhenSent();

  // Mot de passe provisoire : tout le reste est bloqué par l'API.
  useEffect(() => {
    if (user?.mustChangePassword === true) router.replace(CHANGE_PASSWORD_PATH);
  }, [user, router]);

  // Mot de passe provisoire : aucun élément du cadre ne s'affiche, donc aucune requête ne part
  // (menu, alertes, cloche…) ; l'écran de changement de mot de passe est hors de ce cadre.
  const mustChange = user?.mustChangePassword === true;

  const [scanOpen, setScanOpen] = useState(false);
  const wideScreen = useMediaQuery("(min-width: 768px)");
  const desktop = useMediaQuery("(min-width: 1280px)");
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  // Tablette : le menu complet s'ouvre par-dessus l'écran ; changer de page le referme.
  const [drawerOn, setDrawerOn] = useState<string | null>(null);
  const drawer = !desktop && drawerOn === pathname;
  const fullBleed = FULL_BLEED_PATHS.includes(pathname);
  const wide = WIDE_PATHS.includes(pathname);
  const focus = FOCUS_PATHS.includes(pathname) || isFormPath(pathname);

  if (mustChange) {
    return <div role="status" aria-busy className="min-h-dvh bg-background" />;
  }

  return (
    <div
      className={cn(
        "flex min-h-dvh [--side-w:0px] md:[--side-w:92px]",
        !collapsed && "xl:[--side-w:260px]",
      )}
      onKeyDown={(event) => {
        if (event.key === "Escape") setDrawerOn(null);
      }}
    >
      {user !== undefined ? (
        <SideRail
          user={user}
          onExpand={() => (desktop ? setCollapsed(false) : setDrawerOn(pathname))}
          className={cn("md:flex", !collapsed && "xl:hidden")}
        />
      ) : null}
      {drawer ? (
        <div
          aria-hidden
          onClick={() => setDrawerOn(null)}
          className="fixed inset-0 z-40 bg-overlay"
        />
      ) : null}
      {user !== undefined ? (
        <Sidebar
          user={user}
          onCollapse={() => (desktop ? setCollapsed(true) : setDrawerOn(null))}
          className={cn(!collapsed && "xl:flex", drawer && "fixed left-0 z-50 flex")}
        />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col">
        {user !== undefined && wideScreen ? <TopBar user={user} /> : null}
        <main
          className={cn(
            "animate-screen mx-auto w-full flex-1 p-4 pb-28 md:max-w-[760px] md:px-10 md:pb-24 md:pt-6 xl:max-w-[1040px] xl:px-10 xl:py-6",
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
            wide && "md:right-[calc(clamp(280px,(100vw-var(--side-w))*0.34,380px)+24px)]",
          )}
        />
      ) : null}
      <AccountWatch enabled={user !== undefined} />
      <ConnectionToast />
      <ScanSheet open={scanOpen} onClose={() => setScanOpen(false)} />
    </div>
  );
}
