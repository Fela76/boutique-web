"use client";

import { Search, SlidersHorizontal, Truck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { CategoryTile } from "@/components/shared/CategoryTile";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { FilterSheet } from "@/components/shared/list/FilterSheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { formatGNF, formatQuantity } from "@/lib/format";
import { useReorder } from "../api/queries";
import type { ReorderLine } from "../api/schemas";
import { purchaseHref } from "../lib/purchase-link";
import { pluralizeUnit } from "../lib/movement-display";

/** « 1 carton · 24 pièces », ou « 17 pièces » quand le produit n'a pas de conditionnement. */
function proposalLabel(line: ReorderLine): { main: string; detail: string | null } {
  const { quantite, conditionnement, quantiteBase } = line.proposition;
  const unit = (count: number) => pluralizeUnit(line.unite.nom, count);
  if (conditionnement === null) {
    return { main: `${formatQuantity(quantite)} ${unit(quantite)}`, detail: null };
  }
  return {
    main: `${formatQuantity(quantite)} ${pluralizeUnit(conditionnement.nom, quantite)}`,
    detail: `${formatQuantity(quantiteBase)} ${unit(quantiteBase)}`,
  };
}

const NO_SUPPLIER = "_none";

function Line({ line }: { line: ReorderLine }) {
  const t = useTranslations("stock.aCommander");
  const proposal = proposalLabel(line);
  return (
    <li className="flex min-h-16 items-center gap-3 py-3">
      <CategoryTile
        categoryId={line.categorie?.id ?? null}
        categoryName={line.categorie?.nom ?? null}
        imageUrl={line.imageUrl ?? null}
        className="size-11 rounded-[14px]"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{line.nom}</span>
        <span className="block truncate text-sm text-muted-foreground tabular-nums">
          {t("stockSeuil", {
            stock: formatQuantity(line.stock),
            seuil: formatQuantity(line.seuilAlerte),
          })}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-sm font-bold tabular-nums">{proposal.main}</span>
        <span className="block text-xs text-muted-foreground tabular-nums">
          {[proposal.detail, line.cout === null ? null : formatGNF(line.cout)]
            .filter((part): part is string => part !== null)
            .join(" · ")}
        </span>
      </span>
    </li>
  );
}

/**
 * « À commander » (STK-04) : les produits au seuil ou en dessous, groupés par
 * fournisseur principal, avec la quantité proposée en conditionnements. Le bouton
 * « Créer l'achat » arrive avec les achats.
 */
export function ReorderScreen() {
  const t = useTranslations("stock.aCommander");
  const [state, setState] = useQueryStates({
    q: parseAsString.withDefault(""),
    fournisseur: parseAsString,
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const search = useDebouncedValue(state.q, 300);
  const reorder = useReorder(search);
  const everything = useReorder("");
  const supplierFilter = state.fournisseur;
  const isFiltered = state.q.trim() !== "" || supplierFilter !== null;
  const groups = (reorder.data?.groupes ?? []).filter(
    (group) =>
      supplierFilter === null || (group.fournisseurId ?? NO_SUPPLIER) === supplierFilter,
  );
  const shown = groups.reduce((sum, group) => sum + group.produits, 0);
  const supplierOptions = (everything.data?.groupes ?? []).map((group) => ({
    value: group.fournisseurId ?? NO_SUPPLIER,
    label: group.fournisseur ?? t("sansFournisseur"),
  }));

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        backHref="/stock"
        {...(reorder.isSuccess
          ? { subtitle: t("sousTitre", { count: reorder.data.produits }) }
          : {})}
      />
      <div className="flex flex-col gap-4">
        <div className="flex gap-2">
          <label className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-full border border-border-strong bg-card px-4">
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={state.q}
              onChange={(event) => void setState({ q: event.target.value })}
              placeholder={t("rechercher")}
              aria-label={t("rechercher")}
              className="min-w-0 flex-1 bg-transparent text-base outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="press flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border border-border-strong bg-card px-3 text-sm font-semibold"
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            {t("filtres")}
            {supplierFilter !== null ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
                1
              </span>
            ) : null}
          </button>
        </div>
        {reorder.isSuccess && everything.isSuccess ? (
          <div className="-mt-1 flex items-center gap-3 px-0.5 text-[13px] text-muted-foreground">
            <span className="whitespace-nowrap tabular-nums">
              {isFiltered
                ? t("compteurFiltre", { count: shown, total: everything.data.produits })
                : t("produits", { count: everything.data.produits })}
            </span>
            {supplierFilter !== null ? (
              <button
                type="button"
                onClick={() => void setState({ fournisseur: null })}
                className="font-semibold text-primary"
              >
                {t("effacer")}
              </button>
            ) : null}
            <span className="flex-1" />
            <select
              aria-label={t("tri")}
              defaultValue="stock"
              className="h-9 max-w-[180px] min-w-0 rounded-[10px] border border-border bg-card px-2 text-[13px] text-foreground"
            >
              <option value="stock">{t("triStock")}</option>
            </select>
          </div>
        ) : null}
        <FilterSheet
          open={filtersOpen}
          groups={[
            { id: "fournisseur", label: t("fournisseur"), options: supplierOptions },
          ]}
          values={{ fournisseur: supplierFilter }}
          onApply={(values) => {
            void setState({ fournisseur: values["fournisseur"] ?? null });
            setFiltersOpen(false);
          }}
          onClose={() => setFiltersOpen(false)}
        />
        {reorder.isPending ? (
          <div
            role="status"
            aria-label={t("chargement")}
            className="h-32 animate-pulse rounded-card bg-muted"
          />
        ) : null}
        {reorder.isError ? (
          <Card className="flex flex-col items-center gap-3 py-6 text-center">
            <p role="alert" className="font-semibold text-destructive">
              {t("erreur")}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void reorder.refetch()}
            >
              {t("reessayer")}
            </Button>
          </Card>
        ) : null}
        {reorder.isSuccess && groups.length === 0 ? (
          <Card className="py-8 text-center">
            <p className="font-semibold">
              {isFiltered ? t("aucunResultat") : t("rienAcommander")}
            </p>
            {isFiltered ? null : (
              <p className="mt-1 text-sm text-muted-foreground">
                {t("rienAcommanderAide")}
              </p>
            )}
          </Card>
        ) : null}
        {groups.map((group) => (
          <Card
            key={group.fournisseurId ?? "sans-fournisseur"}
            className="px-4 pt-4 pb-1"
          >
            <header className="flex items-center gap-3 pb-2">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-muted text-primary">
                <Truck className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-bold">
                  {group.fournisseur ?? t("sansFournisseur")}
                </h2>
                <p className="truncate text-sm text-muted-foreground tabular-nums">
                  {t("produits", { count: group.produits })} · {formatGNF(group.total)}
                </p>
              </div>
            </header>
            <ul className="divide-y divide-border">
              {group.lignes.map((line) => (
                <Line key={line.productId} line={line} />
              ))}
            </ul>
            <Link
              href={purchaseHref(group)}
              className="mt-1 mb-3 flex min-h-12 items-center justify-center rounded-full bg-primary px-4 font-semibold text-primary-foreground"
            >
              {t("creerAchat")}
            </Link>
          </Card>
        ))}
      </div>
    </>
  );
}
