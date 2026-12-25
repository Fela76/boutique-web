"use client";

import { History } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { formatWeekdayDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DEFAULT_PERIOD, PERIODS, isPeriod, periodDays } from "../lib/period";
import { ExportPanel, PdfButton } from "./ReportExports";
import { SalesBlocks } from "./SalesBlocks";
import { StockBlocks } from "./StockBlocks";

const PARAMS = {
  periode: parseAsString.withDefault(DEFAULT_PERIOD),
};

/**
 * Rapports de l'administrateur (RAP-02 à RAP-05) : une seule page qui défile, comme le design.
 * Ventes et encaissements, moyens de paiement, vendeurs, meilleures ventes, puis le stock
 * (valeur, marge, pertes, produits qui dorment) sur la période choisie.
 */
export function ReportsScreen() {
  const wide = useMediaQuery("(min-width: 768px)");
  const t = useTranslations("rapports");
  const [state, setState] = useQueryStates(PARAMS);
  const [now] = useState(() => new Date());
  const period = isPeriod(state.periode) ? state.periode : DEFAULT_PERIOD;
  const days = periodDays(period, now);

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        subtitle={formatWeekdayDate(now.toISOString())}
        backHref="/plus"
        action={
          wide ? (
            <div className="flex items-center gap-2">
              <Link
                href="/ventes/historique"
                className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-border-strong bg-card px-4 text-sm font-bold"
              >
                <History className="size-4" aria-hidden />
                {t("historique")}
              </Link>
              <PdfButton period={days} />
            </div>
          ) : (
            <PdfButton period={days} />
          )
        }
      />
      <div className="flex flex-col gap-4">
        {wide ? null : (
          <Link
            href="/ventes/historique"
            className="press flex min-h-12 items-center justify-center gap-2 rounded-full border border-border-strong bg-card font-bold"
          >
            <History className="size-[18px]" aria-hidden />
            {t("historique")}
          </Link>
        )}
        <div
          role="radiogroup"
          aria-label={t("periode.titre")}
          className="grid grid-cols-4 gap-1 rounded-full bg-muted p-1"
        >
          {PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={value === period}
              onClick={() => void setState({ periode: value })}
              className={cn(
                "press min-h-11 rounded-full px-1 text-sm font-semibold",
                value === period
                  ? "bg-card text-foreground shadow-card"
                  : "text-muted-foreground",
              )}
            >
              {value === "annee" ? t("periode.anneeCourt") : t(`periode.${value}`)}
            </button>
          ))}
        </div>
        <SalesBlocks period={days} />
        <StockBlocks period={days} />
        <ExportPanel period={days} />
      </div>
    </>
  );
}
