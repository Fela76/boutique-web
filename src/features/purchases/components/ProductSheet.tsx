"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { formatQuantity } from "@/lib/format";
import { fetchPackagings, useProductsToBuy } from "../api/queries";
import type { PackagingChoice, PurchasableProduct } from "../api/schemas";

/** Ajouter un produit à l'achat : on le cherche par nom, ses conditionnements sont chargés au choix. */
export function ProductSheet({
  open,
  onClose,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (product: PurchasableProduct, packagings: PackagingChoice[]) => void;
}) {
  const t = useTranslations("achats.formulaire.produit");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const search = useDebouncedValue(query, 300);
  const choices = useProductsToBuy(search);

  async function pick(product: PurchasableProduct): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      onAdd(product, await fetchPackagings(product.id));
      setQuery("");
    } catch {
      setError(t("erreurConditionnements"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <FullScreenSheet open={open} title={t("titre")} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <label className="flex min-h-12 items-center gap-2 rounded-field bg-muted px-4">
          <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <input
            maxLength={100}
            type="search"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("rechercher")}
            aria-label={t("rechercher")}
            className="min-w-0 flex-1 bg-transparent text-base outline-none"
          />
        </label>
        <FormError message={error} />
        {choices.isError ? (
          <p role="alert" className="text-destructive">
            {t("erreurRecherche")}
          </p>
        ) : null}
        {choices.isSuccess && choices.data.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">{t("aucun")}</p>
        ) : null}
        <ul className="divide-y divide-border">
          {(choices.data ?? []).map((product) => (
            <li key={product.id}>
              <button
                type="button"
                disabled={loading}
                onClick={() => void pick(product)}
                className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left disabled:opacity-50"
              >
                <span className="min-w-0 truncate font-semibold">{product.nom}</span>
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {t("stock", {
                    quantite: formatQuantity(product.stock),
                    unite: product.unite.nom,
                  })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </FullScreenSheet>
  );
}
