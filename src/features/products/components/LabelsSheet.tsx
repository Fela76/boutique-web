"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { Packaging, Product } from "../api/schemas";
import {
  labelsUrl,
  LABELS_PER_PAGE,
  MAX_COPIES,
  pagesFor,
  parseCopies,
} from "../lib/labels";

interface LabelsSheetProps {
  open: boolean;
  product: Product;
  packagings: readonly Packaging[];
  onClose: () => void;
}

/** Étiquettes à imprimer (PRD-04) : combien, et pour le produit ou l'un de ses conditionnements. */
export function LabelsSheet({ open, product, packagings, onClose }: LabelsSheetProps) {
  const t = useTranslations("produits.etiquettes");
  return (
    <FullScreenSheet open={open} title={t("titre")} onClose={onClose}>
      {open ? <LabelsForm product={product} packagings={packagings} /> : null}
    </FullScreenSheet>
  );
}

function LabelsForm({
  product,
  packagings,
}: Pick<LabelsSheetProps, "product" | "packagings">) {
  const t = useTranslations("produits.etiquettes");
  const [copiesText, setCopiesText] = useState(String(LABELS_PER_PAGE));
  const [packagingId, setPackagingId] = useState<string | null>(null);
  const copies = parseCopies(copiesText);
  // Un conditionnement ne s'étiquette que s'il a son propre code-barres.
  const withCode = packagings.filter((packaging) => packaging.codeBarres !== null);

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">{t("aide")}</p>

      {withCode.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">{t("quoi")}</legend>
          {[
            { id: null, label: product.nom },
            ...withCode.map((p) => ({ id: p.id, label: `${product.nom} — ${p.nom}` })),
          ].map((choice) => (
            <label
              key={choice.id ?? "produit"}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-[14px] border px-3",
                packagingId === choice.id
                  ? "border-primary bg-muted"
                  : "border-border bg-card",
              )}
            >
              <input
                type="radio"
                name="cible"
                checked={packagingId === choice.id}
                onChange={() => setPackagingId(choice.id)}
              />
              <span className="truncate">{choice.label}</span>
            </label>
          ))}
        </fieldset>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="copies">{t("nombre")}</Label>
        <Input
          id="copies"
          inputMode="numeric"
          value={copiesText}
          aria-invalid={copies === null}
          onChange={(event) => setCopiesText(event.target.value)}
        />
        <p
          className={cn(
            "text-xs",
            copies === null ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {copies === null
            ? t("nombreInvalide", { max: MAX_COPIES })
            : t("pages", { count: pagesFor(copies) })}
        </p>
      </div>

      {copies === null ? (
        <span
          aria-disabled="true"
          className="flex min-h-14 items-center justify-center gap-2 rounded-md bg-primary px-6 text-lg font-medium text-primary-foreground opacity-50"
        >
          <Printer className="size-5" aria-hidden />
          {t("ouvrir")}
        </span>
      ) : (
        <a
          href={labelsUrl({
            productId: product.id,
            copies,
            ...(packagingId !== null ? { packagingId } : {}),
          })}
          target="_blank"
          rel="noopener"
          className="flex min-h-14 items-center justify-center gap-2 rounded-md bg-primary px-6 text-lg font-medium text-primary-foreground"
        >
          <Printer className="size-5" aria-hidden />
          {t("ouvrir")}
        </a>
      )}
    </div>
  );
}
