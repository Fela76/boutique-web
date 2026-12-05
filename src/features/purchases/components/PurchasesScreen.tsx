"use client";

import { Plus, Truck, Users } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { FilterableList } from "@/components/shared/list/FilterableList";
import type { FilterGroup, FilterValues } from "@/components/shared/list/types";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { usePurchases } from "../api/queries";
import { PAYMENT_STATUSES, RECEPTION_STATUSES } from "../api/schemas";
import { PERIODS, toApiQuery, type PeriodKey } from "../lib/purchases-query";
import { PurchaseRow } from "./PurchaseRow";

const FILTER_PARAMS = {
  q: parseAsString.withDefault(""),
  paiement: parseAsString,
  reception: parseAsString,
  periode: parseAsString,
  fournisseur: parseAsString,
};

/**
 * Écran Achats : ce qui a été commandé, payé et reçu, du plus récent au plus ancien.
 * Recherche, filtres (paiement, réception, période) gardés dans l'URL.
 */
export function PurchasesScreen() {
  const t = useTranslations("achats");
  const [state, setState] = useQueryStates(FILTER_PARAMS);
  const search = useDebouncedValue(state.q, 300);
  const purchases = usePurchases(toApiQuery(state, search));

  const pages = purchases.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages.at(-1)?.meta.total ?? 0;

  const filterGroups: FilterGroup[] = [
    {
      id: "paiement",
      label: t("filtre.paiement"),
      options: PAYMENT_STATUSES.map((value) => ({
        value,
        label: t(`paiement.${value}`),
      })),
    },
    {
      id: "reception",
      label: t("filtre.reception"),
      options: RECEPTION_STATUSES.map((value) => ({
        value,
        label: t(`reception.${value}`),
      })),
    },
    {
      id: "periode",
      label: t("filtre.periode"),
      options: (Object.keys(PERIODS) as PeriodKey[]).map((value) => ({
        value,
        label: t(`periode.${value}`),
      })),
    },
  ];

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        subtitle={t("sousTitre")}
        backHref="/plus"
        action={
          <Link
            href="/achats/nouveau"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Plus className="size-5" aria-hidden />
            <span className="sr-only">{t("nouveau")}</span>
          </Link>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2.5">
        {[
          { href: "/fournisseurs", icon: Users, label: t("fournisseurs") },
          { href: "/stock/a-commander", icon: Truck, label: t("aCommander") },
        ].map(({ href, icon: Icon, label }) => (
          <Link
            key={href}
            href={href}
            className="press flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-card px-3 text-[15px] font-semibold shadow-card"
          >
            <Icon className="size-[18px]" aria-hidden />
            {label}
          </Link>
        ))}
      </div>
      <FilterableList
        items={items}
        total={total}
        status={purchases.isPending ? "loading" : purchases.isError ? "error" : "ready"}
        getKey={(purchase) => purchase.id}
        renderItem={(purchase) => <PurchaseRow purchase={purchase} />}
        searchValue={state.q}
        onSearchChange={(value) => void setState({ q: value })}
        searchPlaceholder={t("rechercher")}
        filterGroups={filterGroups}
        filterValues={{
          paiement: state.paiement,
          reception: state.reception,
          periode: state.periode,
        }}
        onFiltersChange={(values: FilterValues) =>
          void setState({
            paiement: values.paiement ?? null,
            reception: values.reception ?? null,
            periode: values.periode ?? null,
          })
        }
        sortValue="recents"
        sortOptions={[{ value: "recents", label: t("tri.recents") }]}
        onSortChange={() => undefined}
        onClear={() =>
          void setState({
            q: "",
            paiement: null,
            reception: null,
            periode: null,
            fournisseur: null,
          })
        }
        hasMore={purchases.hasNextPage}
        loadingMore={purchases.isFetchingNextPage}
        onLoadMore={() => void purchases.fetchNextPage()}
        onRetry={() => void purchases.refetch()}
        emptyMessage={t("aucun")}
      />
    </>
  );
}
