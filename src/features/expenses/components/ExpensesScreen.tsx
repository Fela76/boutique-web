"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { formatDate, formatGNF } from "@/lib/format";
import { ExpenseBars } from "./ExpenseBars";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useExpenseCategories, useExpenses, useExpensesSummary } from "../api/queries";
import type { Expense, ExpensesApiQuery } from "../api/schemas";
import { DEFAULT_PERIOD, PERIODS, isPeriod, periodDays } from "../lib/period";

const PARAMS = {
  q: parseAsString.withDefault(""),
  periode: parseAsString.withDefault(DEFAULT_PERIOD),
  categorie: parseAsString,
  statut: parseAsString,
  tri: parseAsString.withDefault("date-desc"),
};

const SORTS = {
  "date-desc": { sortBy: "date", sortOrder: "desc" },
  "date-asc": { sortBy: "date", sortOrder: "asc" },
  "montant-desc": { sortBy: "montant", sortOrder: "desc" },
  "montant-asc": { sortBy: "montant", sortOrder: "asc" },
} as const;

/** La recherche ne part qu'à 2 caractères. */
const MIN_SEARCH = 2;

/**
 * Dépenses (DEP-01) : total de la période et par catégorie, liste filtrable, saisie d'une nouvelle
 * dépense. Une dépense annulée reste visible et ne compte plus dans le total.
 */
export function ExpensesScreen() {
  const t = useTranslations("depenses");
  const tPay = useTranslations("paiement");
  const [state, setState] = useQueryStates(PARAMS);
  const search = useDebouncedValue(state.q, 300);
  const [now] = useState(() => new Date());
  const period = isPeriod(state.periode) ? state.periode : DEFAULT_PERIOD;
  const sort =
    state.tri in SORTS ? SORTS[state.tri as keyof typeof SORTS] : SORTS["date-desc"];
  const query: ExpensesApiQuery = {
    ...periodDays(period, now),
    ...(search.trim().length >= MIN_SEARCH ? { search: search.trim() } : {}),
    ...(state.categorie !== null ? { categoryId: state.categorie } : {}),
    ...(state.statut !== null ? { statut: state.statut } : {}),
    ...sort,
  };
  const expenses = useExpenses(query);
  const summary = useExpensesSummary(query);
  const categories = useExpenseCategories();

  const pages = expenses.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages.at(-1)?.meta.total ?? 0;

  const filterGroups: FilterGroup[] = [
    {
      id: "periode",
      label: t("periode.titre"),
      options: PERIODS.map((value) => ({ value, label: t(`periode.${value}`) })),
    },
    {
      id: "categorie",
      label: t("filtre.categorie"),
      options: (categories.data ?? []).map((c) => ({ value: c.id, label: c.nom })),
    },
    {
      id: "statut",
      label: t("filtre.statut"),
      options: [
        { value: "ACTIVE", label: t("filtre.actives") },
        { value: "ANNULEE", label: t("filtre.annulees") },
      ],
    },
  ];

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        subtitle={period === "mois" ? monthLabel(now) : t(`periode.${period}`)}
        backHref="/plus"
        action={
          <Link
            href="/depenses/nouveau"
            className="press flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Plus className="size-5" aria-hidden />
            <span className="sr-only">{t("ajouter")}</span>
          </Link>
        }
      />
      {summary.data !== undefined ? (
        <SummaryCard
          className="mb-4"
          label={period === "mois" ? t("totalMois") : t("totalPeriode")}
          value={formatGNF(summary.data.total)}
        />
      ) : null}
      {summary.data !== undefined && summary.data.parCategorie.length > 0 ? (
        <ExpenseBars categories={summary.data.parCategorie} />
      ) : null}
      <FilterableList
        items={items}
        total={total}
        status={expenses.isPending ? "loading" : expenses.isError ? "error" : "ready"}
        getKey={(expense) => expense.id}
        renderItem={(expense) => (
          <ExpenseRow expense={expense} method={tPay(`moyens.${expense.moyen}`)} />
        )}
        searchValue={state.q}
        onSearchChange={(value) => void setState({ q: value })}
        searchPlaceholder={t("rechercher")}
        filterGroups={filterGroups}
        filterValues={{
          periode: period === DEFAULT_PERIOD ? null : period,
          categorie: state.categorie,
          statut: state.statut,
        }}
        onFiltersChange={(values: FilterValues) =>
          void setState({
            periode: values.periode ?? DEFAULT_PERIOD,
            categorie: values.categorie ?? null,
            statut: values.statut ?? null,
          })
        }
        sortValue={state.tri in SORTS ? state.tri : "date-desc"}
        sortOptions={[
          { value: "date-desc", label: t("tri.recent") },
          { value: "date-asc", label: t("tri.ancien") },
          { value: "montant-desc", label: t("tri.grand") },
          { value: "montant-asc", label: t("tri.petit") },
        ]}
        onSortChange={(value) => void setState({ tri: value })}
        onClear={() =>
          void setState({ q: "", periode: DEFAULT_PERIOD, categorie: null, statut: null })
        }
        hasMore={expenses.hasNextPage}
        loadingMore={expenses.isFetchingNextPage}
        onLoadMore={() => void expenses.fetchNextPage()}
        onRetry={() => void expenses.refetch()}
        emptyMessage={t("aucune")}
      />
    </>
  );
}

/** « Novembre 2026 » : le mois en cours, en majuscule. */
function monthLabel(now: Date): string {
  const text = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "Africa/Conakry",
  }).format(now);
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

function ExpenseRow({ expense, method }: { expense: Expense; method: string }) {
  const t = useTranslations("depenses");
  const cancelled = expense.annulation !== null;
  return (
    <Link
      href={`/depenses/${expense.id}`}
      className={`flex min-h-16 items-center gap-3 py-3 ${cancelled ? "opacity-60" : ""}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {[expense.categorie, expense.description]
            .filter((x) => x !== null && x !== "")
            .join(" · ")}
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {[formatDate(expense.date), method, cancelled ? t("annuleeMinuscule") : null]
            .filter((x) => x !== null)
            .join(" · ")}
        </span>
      </span>
      <span
        className={`shrink-0 font-bold tabular-nums ${cancelled ? "line-through" : ""}`}
      >
        {formatGNF(expense.montant)}
      </span>
    </Link>
  );
}
