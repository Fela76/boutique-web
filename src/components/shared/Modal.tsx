"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /**
   * Bouton(s) d'action importante (« Valider », « Enregistrer »…). Le bouton
   * « Fermer » est ajouté à gauche, comme dans le design. Sans `actions`, la
   * fenêtre n'affiche que la croix.
   */
  actions?: ReactNode;
  /**
   * Par défaut, le focus va sur la croix. Une fenêtre dont le premier geste est de saisir (un prix, une
   * quantité) met `focusCross={false}` et donne `autoFocus` à son champ : le clavier s'ouvre aussitôt.
   */
  focusCross?: boolean;
}

/**
 * Fenêtre du design : feuille qui monte du bas sur téléphone, fenêtre centrée
 * de 560 px au maximum dès la tablette. Croix ronde en haut à droite, clic sur
 * le voile ou touche Échap pour fermer, « Fermer » à côté de l'action.
 */
export function Modal({
  open,
  title,
  onClose,
  children,
  actions,
  focusCross = true,
}: ModalProps) {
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

  if (!open || typeof document === "undefined") return null;

  // Montée sur <body> : une fenêtre ouverte depuis un formulaire (encaissement…) ne doit pas
  // être un formulaire imbriqué, sinon son bouton « Créer » valide le formulaire du dessous.
  return createPortal(
    <div
      className="animate-modal fixed inset-0 z-50 flex items-end justify-center bg-overlay backdrop-blur-[4px] md:items-center md:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
        className="animate-sheet flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-modal bg-card shadow-modal md:max-w-[560px] md:rounded-modal"
      >
        <span
          aria-hidden
          className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border md:hidden"
        />
        <header className="flex items-start justify-between gap-3 px-5 pb-2 pt-3 md:pt-5">
          <h2 id={titleId} className="text-[22px] font-extrabold tracking-[-0.01em]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            autoFocus={focusCross}
            className="press flex size-11 shrink-0 items-center justify-center rounded-full bg-muted"
          >
            <X className="size-5" aria-hidden />
            <span className="sr-only">{t("fermerFenetre")}</span>
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-2">{children}</div>
        {actions !== undefined ? (
          <footer className="grid gap-2.5 md:grid-cols-[auto_1fr] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="max-md:sr-only"
            >
              {t("fermer")}
            </Button>
            {actions}
          </footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
