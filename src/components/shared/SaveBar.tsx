"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/**
 * « Enregistrer » collé en bas : il n'apparaît que s'il y a des changements. Sur téléphone il
 * passe au-dessus de la barre de navigation ; sur tablette et ordinateur il reste en bas de la
 * zone de contenu.
 */
export function SaveBar({
  visible,
  pending,
  onSave,
  onCancel,
}: {
  visible: boolean;
  pending: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("enregistrement");
  if (!visible) return null;
  return (
    <div
      role="region"
      aria-label={t("region")}
      className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex gap-3 border-t border-border bg-background px-4 py-3 md:sticky md:inset-x-auto md:bottom-0 md:mt-4 md:rounded-card md:border md:shadow-card"
    >
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={pending}
        onClick={onCancel}
      >
        {t("annuler")}
      </Button>
      <Button
        type="button"
        size="lg"
        className="flex-1"
        disabled={pending}
        onClick={onSave}
      >
        {pending ? t("enCours") : t("enregistrer")}
      </Button>
    </div>
  );
}
