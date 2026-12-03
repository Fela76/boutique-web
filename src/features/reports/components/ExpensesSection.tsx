"use client";

import { useTranslations } from "next-intl";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { formatGNF } from "@/lib/format";
import { useExpensesReport } from "../api/queries";
import type { PeriodQuery } from "../api/schemas";
import { Block, Loading, Rows } from "./parts";

/** Dépenses actives de la période, totaux par catégorie (RAP-04). */
export function ExpensesSection({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports.depenses");
  const report = useExpensesReport(period);

  if (report.isError) {
    return (
      <p role="alert" className="text-destructive">
        {t("erreur")}
      </p>
    );
  }
  if (report.data === undefined) return <Loading label={t("chargement")} />;
  const data = report.data;

  return (
    <div className="flex flex-col gap-5">
      <SummaryCard
        label={t("total")}
        value={formatGNF(data.total)}
        hint={t("nombre", { count: data.nombre })}
      />
      <Block title={t("parCategorie")}>
        <Rows
          empty={t("aucune")}
          rows={data.parCategorie.map((c) => ({
            key: c.categoryId,
            label: c.categorie,
            sub: t("nombre", { count: c.nombre }),
            value: formatGNF(c.total),
          }))}
        />
      </Block>
    </div>
  );
}
