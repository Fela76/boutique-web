"use client";

import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { DEFAULT_PERIOD, PERIODS, isPeriod, periodDays } from "../lib/period";
import { DebtsSection } from "./DebtsSection";
import { ExpensesSection } from "./ExpensesSection";
import { SalesSection } from "./SalesSection";
import { StockSection } from "./StockSection";

const SECTIONS = ["ventes", "stock", "depenses", "dettes"] as const;
type Section = (typeof SECTIONS)[number];

const PARAMS = {
  periode: parseAsString.withDefault(DEFAULT_PERIOD),
  rapport: parseAsString.withDefault("ventes"),
};

/**
 * Rapports de l'administrateur (RAP-02 à RAP-04) : ventes et encaissements, meilleures ventes, stock
 * (valeur, pertes par motif, produits qui dorment), dépenses et dettes, sur la période choisie.
 */
export function ReportsScreen() {
  const t = useTranslations("rapports");
  const [state, setState] = useQueryStates(PARAMS);
  const [now] = useState(() => new Date());
  const period = isPeriod(state.periode) ? state.periode : DEFAULT_PERIOD;
  const section: Section = (SECTIONS as readonly string[]).includes(state.rapport)
    ? (state.rapport as Section)
    : "ventes";
  const days = periodDays(period, now);

  return (
    <>
      <ScreenHeader title={t("titre")} subtitle={t("sousTitre")} backHref="/plus" />
      <div className="mb-4 flex flex-col gap-3">
        <ChoiceChips
          label={t("rapport")}
          options={SECTIONS.map((value) => ({ value, label: t(`sections.${value}`) }))}
          value={section}
          onChange={(value) => void setState({ rapport: value })}
        />
        {section !== "dettes" ? (
          <ChoiceChips
            label={t("periode.titre")}
            options={PERIODS.map((value) => ({ value, label: t(`periode.${value}`) }))}
            value={period}
            onChange={(value) => void setState({ periode: value })}
          />
        ) : null}
      </div>
      {section === "ventes" ? <SalesSection period={days} /> : null}
      {section === "stock" ? <StockSection period={days} /> : null}
      {section === "depenses" ? <ExpensesSection period={days} /> : null}
      {section === "dettes" ? <DebtsSection /> : null}
    </>
  );
}
