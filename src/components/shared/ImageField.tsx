"use client";

import { ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { compressSquareImage, IMAGE_TYPES, ImageError } from "@/lib/image/compress-image";

/**
 * Choisir une image (jpg, png, webp), la recadrer en carré et la compresser sur l'appareil, avec
 * aperçu et « Retirer ». La valeur est une image « data: » prête à envoyer, ou une adresse déjà
 * enregistrée, ou `null`.
 */
export function ImageField({
  value,
  onChange,
  preview,
  maxPx,
  maxKo,
  disabled = false,
  label,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  /** L'aperçu quand il y a une image (par défaut un carré arrondi). */
  preview: (src: string) => ReactNode;
  maxPx: number;
  maxKo: number;
  disabled?: boolean;
  label: string;
}) {
  const t = useTranslations("image");
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File | undefined): Promise<void> {
    if (file === undefined) return;
    setError(null);
    try {
      onChange(await compressSquareImage(file, { maxPx, maxKo }));
    } catch (failure) {
      setError(t(failure instanceof ImageError ? failure.reason : "lecture"));
    }
  }

  const filled = value !== null && value !== "";
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4">
        {filled ? (
          preview(value)
        ) : (
          <span
            aria-hidden
            className="flex size-20 shrink-0 flex-col items-center justify-center gap-1 rounded-field border border-dashed border-border-strong text-[11px] text-subtle"
          >
            <ImageIcon className="size-5" />
          </span>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => input.current?.click()}
          >
            {filled ? t("changer") : t("choisir")}
          </Button>
          {filled ? (
            <Button
              type="button"
              variant="ghost"
              disabled={disabled}
              className="text-destructive"
              onClick={() => {
                setError(null);
                onChange(null);
              }}
            >
              {t("retirer")}
            </Button>
          ) : null}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="sr-only"
        aria-label={label}
        tabIndex={-1}
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <p className="text-xs text-muted-foreground">
        {t("aide", { px: maxPx, ko: maxKo })}
      </p>
      {error !== null ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
