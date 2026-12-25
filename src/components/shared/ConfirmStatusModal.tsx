"use client";

import type { ReactNode } from "react";
import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/ui/button";

/**
 * Fenêtre de confirmation avant un changement d'état (désactiver un client, suspendre un compte…),
 * construite comme celle de la suppression : un titre, une phrase, « Fermer » et le bouton qui confirme.
 */
export function ConfirmStatusModal({
  open,
  title,
  message,
  confirmLabel,
  pending = false,
  destructive = true,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  pending?: boolean;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      actions={
        <Button
          type="button"
          variant={destructive ? "destructive" : "default"}
          disabled={pending}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      }
    >
      <p className="text-sm text-muted-foreground">{message}</p>
      {children}
    </Modal>
  );
}
