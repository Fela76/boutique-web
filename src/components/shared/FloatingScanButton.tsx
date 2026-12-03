"use client";

import { ScanBarcode } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

interface FloatingScanButtonProps {
  onClick: () => void;
  /** Décalage éventuel (sur Vendre, le bouton se place à gauche du panier). */
  className?: string;
}

/**
 * Bouton Scanner flottant : pilule jaune de 60 px en bas à droite, présente
 * partout sauf Connexion, Encaisser, Reçu et formulaires (le cadre de l'app
 * décide où l'afficher).
 */
export function FloatingScanButton({ onClick, className }: FloatingScanButtonProps) {
  const t = useTranslations("navigation");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("scanner")}
      className={cn(
        "press fixed bottom-28 right-4 z-30 flex h-[60px] items-center gap-2 rounded-full bg-accent px-6 text-base font-extrabold text-accent-foreground shadow-modal transition-colors hover:bg-accent-hover md:bottom-6 md:right-6",
        className,
      )}
    >
      <ScanBarcode className="size-6" aria-hidden />
      {t("scannerCourt")}
    </button>
  );
}
