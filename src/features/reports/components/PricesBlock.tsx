"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatGNF } from "@/lib/format";
import { usePricesReport } from "../api/queries";
import type { PeriodQuery, PricesReport } from "../api/schemas";
import { Empty, ListRow, Panel } from "./parts";

const SHOWN = 6;

/** « À quel prix on vend vraiment » : par article et par vendeur, avec l'écart au prix affiché (RG-26). */
export function PricesBlock({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports.prix");
  const report = usePricesReport(period);
  const [all, setAll] = useState(false);
  const rows = report.data?.lignes ?? [];
  const gap = (row: PricesReport["lignes"][number]): string => {
    if (row.ecartMoyen === null) return t("sansPrixAffiche");
    if (row.ecartMoyen === 0) return t("auPrix");
    return row.ecartMoyen < 0
      ? t("moins", { montant: formatGNF(-row.ecartMoyen) })
      : t("plus", { montant: formatGNF(row.ecartMoyen) });
  };
  return (
    <Panel title={t("titre")}>
      {rows.length === 0 ? (
        <Empty>{t("aucun")}</Empty>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {(all ? rows : rows.slice(0, SHOWN)).map((row) => (
              <ListRow
                key={`${row.productId}|${row.libelle}|${row.vendeurId}`}
                label={`${row.nom} · ${row.libelle}`}
                sub={`${row.vendeur} · ${gap(row)}`}
                value={formatGNF(row.prixMoyen)}
              />
            ))}
          </ul>
          {!all && rows.length > SHOWN ? (
            <button
              type="button"
              onClick={() => setAll(true)}
              className="press mt-1 min-h-11 text-sm font-semibold text-primary"
            >
              {t("voirPlus")}
            </button>
          ) : null}
        </>
      )}
    </Panel>
  );
}
