"use client";

import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { CategoryTile } from "@/components/shared/CategoryTile";
import { FormError } from "@/components/shared/FormError";
import { imageFileToDataUrl } from "@/lib/images/resize-image";

/**
 * Photo du produit : prendre une photo, choisir dans la galerie, ou retirer.
 * L'image est réduite sur l'appareil avant d'être gardée avec le produit.
 */
export function ProductImageField({
  value,
  onChange,
}: {
  /** Image actuelle (« data:… » ou chemin) ; chaîne vide si aucune. */
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("produits.formulaire.image");
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file: File | undefined): Promise<void> {
    if (file === undefined) return;
    setBusy(true);
    setError(null);
    const url = await imageFileToDataUrl(file);
    setBusy(false);
    if (url === null) setError(t("erreur"));
    else onChange(url);
  }

  const button =
    "press flex min-h-11 items-center justify-center gap-2 rounded-full border border-border-strong bg-card px-4 text-sm font-bold disabled:opacity-60";

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">{t("titre")}</legend>
      <div className="flex items-center gap-3">
        <CategoryTile
          categoryId={null}
          categoryName={null}
          imageUrl={value === "" ? null : value}
          className="size-20 shrink-0 rounded-[18px]"
          iconClassName="size-8"
        />
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          <button
            type="button"
            className={button}
            disabled={busy}
            onClick={() => cameraRef.current?.click()}
          >
            <Camera className="size-4" aria-hidden />
            {t("prendre")}
          </button>
          <button
            type="button"
            className={button}
            disabled={busy}
            onClick={() => galleryRef.current?.click()}
          >
            <ImagePlus className="size-4" aria-hidden />
            {value === "" ? t("importer") : t("changer")}
          </button>
          {value !== "" ? (
            <button type="button" className={button} onClick={() => onChange("")}>
              <Trash2 className="size-4" aria-hidden />
              {t("retirer")}
            </button>
          ) : null}
        </div>
      </div>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <FormError message={error} />
    </fieldset>
  );
}
