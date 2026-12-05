"use client";

import { FileUp, Plus, ScanBarcode, Tag, Truck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { Card } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useOnlineStatus } from "@/lib/offline/use-online-status";
import { useKeyboardScanner } from "@/lib/scan/use-keyboard-scanner";
import { STOCK_STATES } from "../api/schemas";
import { useCategories, useProducts } from "../api/queries";
import { useProductScan } from "../api/useProductScan";
import { DEFAULT_SORT, SORTS, toApiQuery } from "../lib/list-query";
import { scanMessageKey } from "../lib/scan-lookup";
import { OfflineNotice } from "./OfflineNotice";
import { ProductRow } from "./ProductRow";
import { ScanSheet } from "./ScanSheet";

const FILTER_PARAMS = {
  q: parseAsString.withDefault(""),
  categorie: parseAsString,
  etat: parseAsString,
  statut: parseAsString,
  tri: parseAsString.withDefault(DEFAULT_SORT),
};

/**
 * Écran Produits (PRD-05) : recherche, filtres et tri gardés dans l'URL,
 * pages de 20 avec « Voir plus ». Le bouton « + » n'existe que pour l'admin.
 */
export function ProductsScreen() {
  const t = useTranslations("produits");
  const tScan = useTranslations("scan");
  const router = useRouter();
  const online = useOnlineStatus();
  const { lookup } = useProductScan();
  const { data: user } = useCurrentUser();
  const [scanOpen, setScanOpen] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [state, setState] = useQueryStates(FILTER_PARAMS);

  /** Un scan au lecteur USB ou Bluetooth ouvre directement la fiche du produit. */
  useKeyboardScanner((code) => {
    setScanMessage(null);
    void lookup(code).then((result) => {
      if (result.kind === "found") {
        router.push(`/produits/${result.productId}`);
      } else {
        setScanMessage(tScan(scanMessageKey(result), { code: result.code }));
      }
    });
  }, !scanOpen);
  const search = useDebouncedValue(state.q, 300);
  const products = useProducts(toApiQuery(state, search));
  const categories = useCategories();

  const pages = products.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages.at(-1)?.meta.total ?? 0;

  const filterGroups: FilterGroup[] = [
    {
      id: "categorie",
      label: t("filtre.categorie"),
      options: (categories.data ?? [])
        .filter((category) => category.actif)
        .map((category) => ({ value: category.id, label: category.nom })),
    },
    {
      id: "etat",
      label: t("filtre.etatStock"),
      options: STOCK_STATES.map((value) => ({ value, label: t(`etat.${value}`) })),
    },
    {
      id: "statut",
      label: t("filtre.statut"),
      options: [
        { value: "actifs", label: t("filtre.actifs") },
        { value: "desactives", label: t("filtre.desactives") },
      ],
    },
  ].filter((group) => group.options.length > 0);

  function applyFilters(values: FilterValues): void {
    void setState({
      categorie: values.categorie ?? null,
      etat: values.etat ?? null,
      statut: values.statut ?? null,
    });
  }

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        {...(products.isSuccess ? { subtitle: t("compteur", { count: total }) } : {})}
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScanOpen(true)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground max-md:hidden"
            >
              <ScanBarcode className="size-5" aria-hidden />
              <span className="sr-only">{tScan("bouton")}</span>
            </button>
            {can(user, "products.write") ? (
              <Link
                href="/produits/nouveau"
                className="press flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
              >
                <Plus className="size-5" aria-hidden />
                <span className="sr-only">{t("ajouter")}</span>
              </Link>
            ) : null}
          </div>
        }
      />
      {online ? null : <OfflineNotice />}
      {scanMessage !== null ? (
        <p role="status" className="mb-3 rounded-[14px] bg-muted p-3 text-sm">
          {scanMessage}
        </p>
      ) : null}
      <ScanSheet open={scanOpen} onClose={() => setScanOpen(false)} />
      {can(user, "products.write") ? (
        <div className="mb-3 grid grid-cols-2 gap-3">
          <Link href="/stock/a-commander" className="press block">
            <Card className="flex h-full items-center gap-3 rounded-[18px] p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-cat-1 text-cat-1-fg">
                <Truck className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-bold">{t("aCommander")}</span>
                <span className="block text-xs text-muted-foreground">
                  {t("aCommanderAide")}
                </span>
              </span>
            </Card>
          </Link>
          <Link href="/produits/categories" className="press block">
            <Card className="flex h-full items-center gap-3 rounded-[18px] p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-muted text-primary">
                <Tag className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-bold">{t("categories")}</span>
                <span className="block text-xs text-muted-foreground">{t("gerer")}</span>
              </span>
            </Card>
          </Link>
        </div>
      ) : null}
      {can(user, "products.write") ? (
        <Link
          href="/produits/importer"
          className="press mb-3 flex min-h-11 items-center gap-2 text-[13px] font-semibold text-primary"
        >
          <FileUp className="size-4" aria-hidden />
          {t("importer")} · {t("importerAide")}
        </Link>
      ) : null}
      <FilterableList
        items={items}
        total={total}
        status={products.isPending ? "loading" : products.isError ? "error" : "ready"}
        getKey={(product) => product.id}
        renderItem={(product) => <ProductRow product={product} />}
        searchValue={state.q}
        onSearchChange={(value) => void setState({ q: value })}
        searchPlaceholder={t("rechercher")}
        filterGroups={filterGroups}
        filterValues={{
          categorie: state.categorie,
          etat: state.etat,
          statut: state.statut,
        }}
        onFiltersChange={applyFilters}
        sortValue={state.tri in SORTS ? state.tri : DEFAULT_SORT}
        sortOptions={[
          { value: "nom-asc", label: t("tri.nomAsc") },
          { value: "nom-desc", label: t("tri.nomDesc") },
          { value: "prix-asc", label: t("tri.prixAsc") },
          { value: "prix-desc", label: t("tri.prixDesc") },
          { value: "recents", label: t("tri.recents") },
        ]}
        onSortChange={(value) => void setState({ tri: value })}
        onClear={() =>
          void setState({ q: "", categorie: null, etat: null, statut: null })
        }
        hasMore={products.hasNextPage}
        loadingMore={products.isFetchingNextPage}
        onLoadMore={() => void products.fetchNextPage()}
        onRetry={() => void products.refetch()}
        emptyMessage={t("aucun")}
      />
    </>
  );
}
