"use client";

import { ChevronDown, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Label } from "@/components/ui/label";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useProductChoices } from "../api/queries";
import type { ProductChoice } from "../api/schemas";
import { pluralizeUnit } from "../lib/movement-display";

/** Choix du produit par recherche sur le serveur (la boutique peut en avoir des milliers). */
export function ProductPicker({
  value,
  onChange,
  invalid = false,
}: {
  value: ProductChoice | null;
  onChange: (product: ProductChoice) => void;
  invalid?: boolean;
}) {
  const t = useTranslations("stock.sortie");
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query, 300);
  const choices = useProductChoices(search);

  return (
    <div className="flex flex-col gap-1.5">
      <Label id={`${fieldId}-label`} htmlFor={fieldId}>
        {t("produit")}
      </Label>
      <button
        id={fieldId}
        type="button"
        aria-labelledby={`${fieldId}-label ${fieldId}-value`}
        onClick={() => setOpen(true)}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-border bg-background px-3 text-left text-base",
          invalid && "border-destructive",
        )}
      >
        <span
          id={`${fieldId}-value`}
          className={cn("truncate", value === null && "text-muted-foreground")}
        >
          {value?.nom ?? t("choisirProduit")}
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      <FullScreenSheet open={open} title={t("produit")} onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-3">
          <label className="flex min-h-12 items-center gap-2 rounded-md border border-border bg-card px-3">
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("rechercher")}
              aria-label={t("rechercher")}
              className="min-w-0 flex-1 bg-transparent text-base outline-none"
            />
          </label>
          {choices.isError ? (
            <p role="alert" className="text-destructive">
              {t("erreurRecherche")}
            </p>
          ) : null}
          {choices.isSuccess && choices.data.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">{t("aucunProduit")}</p>
          ) : null}
          <ul className="divide-y divide-border">
            {(choices.data ?? []).map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(product);
                    setOpen(false);
                  }}
                  className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left"
                >
                  <span className="min-w-0 truncate font-semibold">{product.nom}</span>
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {formatQuantity(product.stock)}{" "}
                    {pluralizeUnit(product.unite.nom, product.stock)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </FullScreenSheet>
    </div>
  );
}
