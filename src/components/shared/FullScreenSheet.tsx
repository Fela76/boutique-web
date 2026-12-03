"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, type ReactNode } from "react";

interface FullScreenSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Bouton d'action collé en bas (par exemple « Enregistrer »). */
  footer?: ReactNode;
}

/**
 * Feuille plein écran des formulaires : tout l'écran sur téléphone, une colonne
 * centrée de 760 px sur grand écran. Se ferme avec la croix ou la touche Échap.
 */
export function FullScreenSheet({
  open,
  title,
  onClose,
  children,
  footer,
}: FullScreenSheetProps) {
  const t = useTranslations("navigation");
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-center animate-modal bg-overlay backdrop-blur-[4px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex h-full w-full flex-col bg-background md:max-w-[760px]"
      >
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 id={titleId} className="text-[22px] font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="press flex size-11 items-center justify-center rounded-full border border-border-strong bg-card"
          >
            <X className="size-5" aria-hidden />
            <span className="sr-only">{t("fermer")}</span>
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
        {footer !== undefined ? (
          <footer className="border-t border-border bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
