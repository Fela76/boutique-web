"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLogout } from "@/components/layout/use-logout";
import { cn } from "@/lib/utils";

/**
 * « Se déconnecter » du design : pilule pleine largeur, texte rouge. Sur le
 * téléphone, c'est le seul endroit (Plus et Réglages) : il n'y a plus de bandeau.
 */
export function LogoutButton({ tinted = false }: { tinted?: boolean }) {
  const t = useTranslations("menu");
  const logout = useLogout();
  return (
    <button
      type="button"
      onClick={() => void logout()}
      className={cn(
        "press flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-destructive",
        tinted ? "bg-destructive-muted" : "border border-border bg-card shadow-card",
      )}
    >
      <LogOut className="size-5" aria-hidden />
      {t("deconnexion")}
    </button>
  );
}
