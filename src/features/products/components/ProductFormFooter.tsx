"use client";

import { useTranslations } from "next-intl";
import { FormFooter } from "@/components/shared/FormFooter";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/lib/hooks/use-media-query";

/**
 * Bas du formulaire produit. Téléphone : « Enregistrer » collé en bas, « Désactiver » dessous.
 * Tablette et ordinateur : les deux boutons côte à côte, rangés à droite.
 */
export function ProductFormFooter({
  saving,
  edit,
  onToggleActive,
}: {
  saving: boolean;
  /** Présent en modification : le produit est-il actif ? */
  edit: { actif: boolean } | null;
  onToggleActive: () => void;
}) {
  const t = useTranslations("produits.formulaire");
  const wide = useMediaQuery("(min-width: 768px)");
  const save = (
    <Button type="submit" size="lg" className="w-full" disabled={saving}>
      {saving ? t("enregistrement") : t("enregistrer")}
    </Button>
  );
  const toggle =
    edit === null ? null : (
      <Button
        type="button"
        variant={edit.actif ? "destructive" : "outline"}
        onClick={onToggleActive}
      >
        {edit.actif ? t("desactiver") : t("reactiver")}
      </Button>
    );
  return (
    <>
      <FormFooter>
        {wide && toggle !== null ? (
          <div className="flex items-center gap-3">
            {toggle}
            {save}
          </div>
        ) : (
          save
        )}
      </FormFooter>
      {wide ? null : toggle}
    </>
  );
}
