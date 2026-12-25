"use client";

import { AddButton } from "@/components/shared/AddButton";
import {
  FileUp,
  PackagePlus,
  PackageSearch,
  ScanBarcode,
  Tag,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { ShortcutTile } from "@/components/shared/ShortcutTile";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useOnlineStatus } from "@/lib/offline/use-online-status";
import { useKeyboardScanner } from "@/lib/scan/use-keyboard-scanner";
import { STOCK_STATES } from "../api/schemas";
import { useToCompleteCount } from "@/lib/quick-add/queries";
import { useCategories, useProducts } from "../api/queries";
import { useProductScan } from "../api/useProductScan";
import { DEFAULT_SORT, toApiQuery } from "../lib/list-query";
import { scanMessageKey } from "../lib/scan-lookup";
import { OfflineNotice } from "./OfflineNotice";
import { ProductRow } from "./ProductRow";
import { ScanSheet } from "./ScanSheet";
import { productHref } from "@/lib/routes";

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
  const tAjouter = useTranslations("produits.ajoutProduit");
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
        router.push(productHref(result.productId));
      } else {
        setScanMessage(tScan(scanMessageKey(result), { code: result.code }));
      }
    });
  }, !scanOpen);
  const search = useDebouncedValue(state.q, 300);
  const products = useProducts(toApiQuery(state, search));
  const categories = useCategories();
  const toComplete = useToCompleteCount(can(user, "products.write")).data;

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
              <AddButton href="/produits/nouveau" label={t("ajouter")} />
            ) : null}
          </div>
        }
      />
      {online ? null : <OfflineNotice />}
      {scanMessage !== null ? (
        <p role="status" className="mb-3 rounded-field bg-muted p-3 text-sm">
          {scanMessage}
        </p>
      ) : null}
      <ScanSheet open={scanOpen} onClose={() => setScanOpen(false)} />
      {can(user, "products.quick-create") || can(user, "products.write") ? (
        // Téléphone : bandeau puis 2 × 2 raccourcis. Tablette : bandeau puis 4 raccourcis en ligne.
        // Ordinateur : tout sur une seule ligne.
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          {can(user, "products.quick-create") ? (
            <Link
              href="/produits/ajouter"
              className="press col-span-2 flex min-h-14 items-center gap-3 rounded-card bg-accent px-4 py-2 text-accent-foreground md:col-span-4 xl:col-span-2"
            >
              <PackagePlus className="size-6 shrink-0" aria-hidden />
              <span className="flex min-w-0 flex-col">
                <span className="font-bold">{tAjouter("bouton")}</span>
                <span className="text-xs opacity-80">{tAjouter("boutonAide")}</span>
              </span>
            </Link>
          ) : null}
          {can(user, "products.write") ? (
            <>
              <ShortcutTile
                href="/stock/a-commander"
                icon={Truck}
                label={t("aCommander")}
                tone="bg-cat-1 text-cat-1-fg"
              />
              <ShortcutTile
                href="/produits/categories"
                icon={Tag}
                label={t("categories")}
              />
              <ShortcutTile
                href="/produits/a-completer"
                icon={PackageSearch}
                label={tAjouter("aCompleterTitre")}
                hint={tAjouter("aCompleterAide")}
                tone="bg-accent text-accent-foreground"
                count={toComplete ?? 0}
                countLabel={tAjouter("aCompleterTitre")}
                highlight
              />
              <ShortcutTile
                href="/produits/importer"
                icon={FileUp}
                label={t("importer")}
                hint={t("importerAide")}
              />
            </>
          ) : null}
        </div>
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
