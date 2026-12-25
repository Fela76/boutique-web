"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { History, ScanLine, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";
import { CameraScanner } from "@/components/shared/CameraScanner";
import { isOfflineError } from "@/lib/api/errors";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { StatCard } from "@/components/shared/StatCard";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { can } from "@/lib/auth/permissions";
import { formatDateTime, formatGNF, formatWeekdayDate } from "@/lib/format";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { getDb } from "@/lib/offline/db";
import { loadCatalogIndex } from "@/lib/offline/local-catalog";
import { useSales, useSalesSummary } from "../api/queries";
import { dayRange, readSearch } from "../lib/day-range";
import { SaleRow } from "./SaleRow";
import { saleHref } from "@/lib/routes";

const PARAMS = {
  q: parseAsString.withDefault(""),
  statut: parseAsString,
};

/**
 * « Ventes du jour » (VTE-10, HIS-01) : les ventes d'aujourd'hui avec le total du jour
 * (hors annulées, RG-10), recherche par numéro, client ou produit, et scan : un code-barres
 * de produit montre les ventes qui le contiennent, le QR d'un reçu ouvre la vente.
 * Les ventes faites sur cet appareil et pas encore envoyées apparaissent en tête.
 */
export function SalesTodayScreen() {
  const wide = useMediaQuery("(min-width: 768px)");
  const t = useTranslations("ventesJour");
  const router = useRouter();
  const user = useCurrentUser().data;
  const [state, setState] = useQueryStates(PARAMS);
  const [product, setProduct] = useState<{ id: string; nom: string } | null>(null);
  const [camera, setCamera] = useState(false);
  const search = useDebouncedValue(state.q, 300);
  const [range] = useState(() => dayRange());

  // Un code-barres connu devient un filtre « produit » ; un identifiant de vente l'ouvre.
  useEffect(() => {
    const intent = readSearch(search);
    if (intent.kind === "saleId") {
      router.push(saleHref(intent.id));
      return;
    }
    if (intent.text === "") return;
    void loadCatalogIndex().then((index) => {
      const match = index?.findByBarcode(intent.text) ?? null;
      if (match !== null) {
        setProduct({ id: match.product.id, nom: match.product.nom });
        void setState({ q: "" });
      }
    });
  }, [search, router, setState]);

  const query = {
    ...range,
    ...(search.trim().length >= 2 && product === null ? { search: search.trim() } : {}),
    ...(product !== null ? { productId: product.id } : {}),
    ...(state.statut !== null ? { statut: state.statut } : {}),
  };
  const sales = useSales(query);
  const summary = useSalesSummary(query);
  const device = useDeviceSales(range.from);
  const pending = device.filter((sale) => sale.waiting);
  // Sans réseau, la liste du serveur manque : on montre toutes les ventes de l'appareil.
  const offline = sales.isError && isOfflineError(sales.error);
  const sent = offline ? device.filter((sale) => !sale.waiting) : [];

  const pages = sales.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages.at(-1)?.meta.total ?? 0;
  const isAdmin = user !== undefined && can(user, "sales.read-all");

  const filterGroups: FilterGroup[] = [
    {
      id: "statut",
      label: t("filtre.statut"),
      options: [
        { value: "VALIDEE", label: t("filtre.validees") },
        { value: "ANNULEE", label: t("filtre.annulees") },
      ],
    },
  ];

  return (
    <>
      <ScreenHeader
        title={isAdmin ? t("titreAdmin") : t("titreVendeur")}
        subtitle={formatWeekdayDate(range.from)}
        backHref="/accueil"
        {...(wide && isAdmin
          ? {
              action: (
                <Link
                  href="/ventes/historique"
                  className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-border-strong bg-card px-4 text-sm font-bold"
                >
                  <History className="size-4" aria-hidden />
                  {t("historique")}
                </Link>
              ),
            }
          : {})}
      />
      {summary.data !== undefined ? (
        <div className="mb-4 grid grid-cols-[1.4fr_1fr_1fr] gap-2">
          <StatCard
            tone="hero"
            label={t("totalDuJour")}
            value={formatGNF(summary.data.total)}
            hint={t("dont", { credit: formatGNF(summary.data.credit) })}
          />
          <StatCard label={t("ventes")} value={summary.data.nombre} />
          <StatCard label={t("enAttenteCourt")} value={pending.length} />
        </div>
      ) : null}
      {!wide && isAdmin ? (
        <Link
          href="/ventes/historique"
          className="press mb-4 flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-base font-bold shadow-card"
        >
          <History className="size-5" aria-hidden />
          {t("historique")}
        </Link>
      ) : null}
      {camera ? (
        <div className="mb-4">
          <CameraScanner
            onDetect={(code) => {
              setCamera(false);
              void setState({ q: code });
            }}
          />
        </div>
      ) : null}
      {product !== null ? (
        <p className="mb-3 flex items-center gap-2 text-sm">
          <StatusBadge tone="neutral">
            {t("produitFiltre", { nom: product.nom })}
          </StatusBadge>
          <button
            type="button"
            className="min-h-11 px-2 underline"
            onClick={() => setProduct(null)}
          >
            {t("retirerProduit")}
          </button>
        </p>
      ) : null}
      {pending.length > 0 ? (
        <ul
          aria-label={t("enAttente")}
          className="mb-3 divide-y divide-border rounded-card border border-border bg-card px-3 shadow-card"
        >
          {pending.map((sale) => (
            <li key={sale.id}>
              <Link
                href={saleHref(sale.id)}
                className="flex min-h-16 items-center gap-3 py-3"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{formatGNF(sale.total)}</span>
                  <span className="block text-sm text-muted-foreground">
                    {formatDateTime(sale.occurredAt)}
                  </span>
                </span>
                <StatusBadge tone="warning">{t("enAttente")}</StatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {offline ? (
        <>
          {device.length === 0 ? (
            <p role="status" className="mb-3 rounded-field bg-muted p-3 text-sm">
              {t("aucuneSurAppareil")}
            </p>
          ) : null}
          {sent.length > 0 ? (
            <ul className="divide-y divide-border rounded-card border border-border bg-card px-3 shadow-card">
              {sent.map((sale) => (
                <li key={sale.id}>
                  <Link
                    href={saleHref(sale.id)}
                    className="flex min-h-16 items-center gap-3 py-3"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{formatGNF(sale.total)}</span>
                      <span className="block text-sm text-muted-foreground">
                        {formatDateTime(sale.occurredAt)}
                      </span>
                    </span>
                    <StatusBadge
                      tone={sale.annulee === undefined ? "success" : "neutral"}
                    >
                      {sale.annulee === undefined ? t("envoyee") : t("annulee")}
                    </StatusBadge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <FilterableList
          items={items}
          total={total}
          status={sales.isPending ? "loading" : sales.isError ? "error" : "ready"}
          getKey={(sale) => sale.id}
          renderItem={(sale) => <SaleRow sale={sale} />}
          searchValue={state.q}
          onSearchChange={(value) => void setState({ q: value })}
          searchPlaceholder={t("rechercher")}
          searchAction={
            <button
              type="button"
              className="press flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
              onClick={() => setCamera((open) => !open)}
            >
              {camera ? (
                <X className="size-[18px]" aria-hidden />
              ) : (
                <ScanLine className="size-[18px]" aria-hidden />
              )}
              <span className="sr-only">
                {camera ? t("fermerScanner") : t("scanner")}
              </span>
            </button>
          }
          filterGroups={filterGroups}
          filterValues={{ statut: state.statut }}
          onFiltersChange={(values: FilterValues) =>
            void setState({ statut: values.statut ?? null })
          }
          onClear={() => {
            setProduct(null);
            void setState({ q: "", statut: null });
          }}
          hasMore={sales.hasNextPage}
          loadingMore={sales.isFetchingNextPage}
          onLoadMore={() => void sales.fetchNextPage()}
          onRetry={() => void sales.refetch()}
          emptyMessage={t("aucune")}
        />
      )}
    </>
  );
}

/** Les ventes de cet appareil faites aujourd'hui ; `waiting` : pas encore envoyée au serveur. */
function useDeviceSales(from: string) {
  return useLiveQuery(
    async () => {
      const db = getDb();
      const waiting = new Set(
        (await db.outbox.filter((op) => op.type === "sale.create").toArray()).map(
          (op) => op.entityId,
        ),
      );
      const sales = await db.sales.where("occurredAt").aboveOrEqual(from).toArray();
      return sales
        .map((sale) => ({ ...sale, waiting: waiting.has(sale.id) }))
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    },
    [from],
    [],
  );
}
