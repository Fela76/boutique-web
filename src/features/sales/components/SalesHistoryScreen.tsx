"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatDate, formatDateTime, formatGNF } from "@/lib/format";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useSales, useSalesSummary, useSellerChoices } from "../api/queries";
import type { SaleListItem } from "../api/schemas";
import {
  AMOUNTS,
  DEFAULT_PERIOD,
  DEFAULT_SORT,
  PERIODS,
  SORTS,
  isPeriod,
  toApiQuery,
  type Period,
} from "../lib/history-query";

const PARAMS = {
  q: parseAsString.withDefault(""),
  periode: parseAsString.withDefault(DEFAULT_PERIOD),
  du: parseAsString,
  au: parseAsString,
  statut: parseAsString,
  moyen: parseAsString,
  type: parseAsString,
  vendeur: parseAsString,
  montant: parseAsString,
  tri: parseAsString.withDefault(DEFAULT_SORT),
};

/** La date du jour d'une vente (« 2026-12-02 ») : sert à grouper la liste par jour. */
const dayOf = (sale: SaleListItem): string => sale.occurredAt.slice(0, 10);

/**
 * Historique des ventes (HIS-02, HIS-03) : période, recherche, filtres, tri, liste groupée
 * par jour, résumé de la période et export PDF ou Excel de la liste filtrée.
 */
export function SalesHistoryScreen() {
  const t = useTranslations("historique");
  const user = useCurrentUser().data;
  const [state, setState] = useQueryStates(PARAMS);
  const search = useDebouncedValue(state.q, 300);
  const [now] = useState(() => new Date());
  const query = toApiQuery(state, search, now);
  const sales = useSales(query);
  const summary = useSalesSummary(query);
  const sellers = useSellerChoices();
  const canExport = can(user, "sales.export");

  const pages = sales.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages.at(-1)?.meta.total ?? 0;
  const firstOfDay = new Set<string>();
  const seen = new Set<string>();
  for (const sale of items) {
    if (!seen.has(dayOf(sale))) {
      seen.add(dayOf(sale));
      firstOfDay.add(sale.id);
    }
  }
  const period: Period = isPeriod(state.periode) ? state.periode : DEFAULT_PERIOD;

  const filterGroups: FilterGroup[] = [
    {
      id: "statut",
      label: t("filtre.statut"),
      options: [
        { value: "VALIDEE", label: t("filtre.validees") },
        { value: "ANNULEE", label: t("filtre.annulees") },
      ],
    },
    {
      id: "type",
      label: t("filtre.type"),
      options: [
        { value: "COMPTANT", label: t("filtre.comptant") },
        { value: "CREDIT", label: t("filtre.credit") },
      ],
    },
    {
      id: "moyen",
      label: t("filtre.moyen"),
      options: (["ESPECES", "ORANGE_MONEY", "MTN_MOMO"] as const).map((value) => ({
        value,
        label: t(`moyens.${value}`),
      })),
    },
    {
      id: "montant",
      label: t("filtre.montant"),
      options: (Object.keys(AMOUNTS) as (keyof typeof AMOUNTS)[]).map((value) => ({
        value,
        label: t(`montants.${value}`),
      })),
    },
    ...(can(user, "sales.read-all") && (sellers.data?.length ?? 0) > 0
      ? [
          {
            id: "vendeur",
            label: t("filtre.vendeur"),
            options: (sellers.data ?? []).map((seller) => ({
              value: seller.id,
              label: seller.nom,
            })),
          },
        ]
      : []),
  ];

  return (
    <>
      <ScreenHeader title={t("titre")} subtitle={t("sousTitre")} backHref="/plus" />
      <div className="mb-4 flex flex-col gap-3">
        <ChoiceChips
          label={t("periode.titre")}
          options={PERIODS.map((value) => ({ value, label: t(`periode.${value}`) }))}
          value={period}
          onChange={(value) => void setState({ periode: value })}
        />
        {period === "perso" ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="histo-du">{t("periode.du")}</Label>
              <Input
                id="histo-du"
                type="date"
                className="h-11"
                value={state.du ?? ""}
                onChange={(event) => void setState({ du: event.target.value || null })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="histo-au">{t("periode.au")}</Label>
              <Input
                id="histo-au"
                type="date"
                className="h-11"
                value={state.au ?? ""}
                onChange={(event) => void setState({ au: event.target.value || null })}
              />
            </div>
          </div>
        ) : null}
      </div>

      {summary.data !== undefined ? (
        <SummaryCard
          className="mb-4"
          label={t("resume.titre", { count: summary.data.nombre })}
          value={formatGNF(summary.data.total)}
          hint={t("resume.detail", {
            encaisse: formatGNF(summary.data.encaisse),
            credit: formatGNF(summary.data.credit),
            remises: formatGNF(summary.data.remises),
          })}
        />
      ) : null}

      {canExport ? <ExportLinks query={query} /> : null}

      <FilterableList
        items={items}
        total={total}
        status={sales.isPending ? "loading" : sales.isError ? "error" : "ready"}
        getKey={(sale) => sale.id}
        renderItem={(sale) => (
          <HistoryRow sale={sale} showDay={firstOfDay.has(sale.id)} />
        )}
        searchValue={state.q}
        onSearchChange={(value) => void setState({ q: value })}
        searchPlaceholder={t("rechercher")}
        filterGroups={filterGroups}
        filterValues={{
          statut: state.statut,
          type: state.type,
          moyen: state.moyen,
          montant: state.montant,
          vendeur: state.vendeur,
        }}
        onFiltersChange={(values: FilterValues) =>
          void setState({
            statut: values.statut ?? null,
            type: values.type ?? null,
            moyen: values.moyen ?? null,
            montant: values.montant ?? null,
            vendeur: values.vendeur ?? null,
          })
        }
        sortValue={state.tri in SORTS ? state.tri : DEFAULT_SORT}
        sortOptions={[
          { value: "date-desc", label: t("tri.recent") },
          { value: "date-asc", label: t("tri.ancien") },
          { value: "total-desc", label: t("tri.grand") },
          { value: "total-asc", label: t("tri.petit") },
        ]}
        onSortChange={(value) => void setState({ tri: value })}
        onClear={() =>
          void setState({
            q: "",
            statut: null,
            type: null,
            moyen: null,
            montant: null,
            vendeur: null,
          })
        }
        hasMore={sales.hasNextPage}
        loadingMore={sales.isFetchingNextPage}
        onLoadMore={() => void sales.fetchNextPage()}
        onRetry={() => void sales.refetch()}
        emptyMessage={t("aucune")}
      />
    </>
  );
}

/**
 * Export PDF ou Excel de la liste filtrée : un simple lien (le navigateur envoie sa session au
 * proxy, qui ajoute le jeton). Pas de pagination : le serveur coupe à 5 000 lignes.
 */
function ExportLinks({ query }: { query: Record<string, string | number | undefined> }) {
  const t = useTranslations("historique.export");
  const params = (format: "pdf" | "xlsx"): string => {
    const search = new URLSearchParams({ format });
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) search.set(key, String(value));
    }
    return `/api/sales/export?${search.toString()}`;
  };
  const className =
    "inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-background px-4 text-sm font-medium hover:bg-muted";
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <a className={className} href={params("pdf")} download="ventes.pdf">
        <Download className="size-4" aria-hidden />
        {t("pdf")}
      </a>
      <a className={className} href={params("xlsx")} download="ventes.xlsx">
        <Download className="size-4" aria-hidden />
        {t("excel")}
      </a>
    </div>
  );
}

function HistoryRow({ sale, showDay }: { sale: SaleListItem; showDay: boolean }) {
  const t = useTranslations("historique");
  return (
    <div>
      {showDay ? (
        <p className="pt-3 text-sm font-semibold text-muted-foreground">
          {formatDate(sale.occurredAt)}
        </p>
      ) : null}
      <Link
        href={`/ventes/${sale.id}`}
        className={`flex min-h-16 items-center gap-3 py-3 ${sale.statut === "ANNULEE" ? "opacity-60" : ""}`}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{sale.numero}</span>
          <span className="block truncate text-sm text-muted-foreground">
            {[
              formatDateTime(sale.occurredAt),
              sale.client ?? t("sansClient"),
              sale.vendeur,
            ].join(" · ")}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="font-bold tabular-nums">{formatGNF(sale.total)}</span>
          {sale.statut === "ANNULEE" ? (
            <StatusBadge tone="danger">{t("annulee")}</StatusBadge>
          ) : sale.resteDu > 0 ? (
            <StatusBadge tone="warning">
              {t("credit", { montant: formatGNF(sale.resteDu) })}
            </StatusBadge>
          ) : null}
        </span>
      </Link>
    </div>
  );
}
