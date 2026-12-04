"use client";

import type { ReactNode } from "react";
import { Modal } from "./Modal";

interface FullScreenSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Bouton d'action principale (par exemple « Enregistrer ») ; « Fermer » est ajouté à sa gauche. */
  footer?: ReactNode;
}

/**
 * Fenêtre des formulaires et des choix : c'est la `Modal` du design (feuille
 * qui monte du bas sur téléphone, fenêtre centrée de 560 px dès la tablette,
 * croix ronde, voile flou). Le nom est gardé pour ne pas toucher aux ~20
 * écrans qui l'utilisent.
 */
export function FullScreenSheet({
  open,
  title,
  onClose,
  children,
  footer,
}: FullScreenSheetProps) {
  return (
    <Modal open={open} title={title} onClose={onClose} actions={footer}>
      {children}
    </Modal>
  );
}
