"use client";

import { useTranslations } from "next-intl";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Button } from "@/components/ui/button";

/** Confirmation avant une action qui ne se défait pas : valider ou abandonner un inventaire. */
export function ConfirmSheet({
  open,
  title,
  message,
  confirmLabel,
  destructive = false,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  pending: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("stock.inventaires.confirmation");
  return (
    <FullScreenSheet
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            size="lg"
            variant={destructive ? "destructive" : "default"}
            disabled={pending}
            onClick={onConfirm}
          >
            {pending ? t("enCours") : confirmLabel}
          </Button>
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            {t("retour")}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <p>{message}</p>
        <FormError message={error} />
      </div>
    </FullScreenSheet>
  );
}
