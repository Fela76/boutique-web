"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatGNF } from "@/lib/format";
import { usePricesReport } from "../api/queries";
import type { PeriodQuery } from "../api/schemas";
import { Empty, ListRow, Panel } from "./parts";

const SHOWN = 6;

/** « À quel prix on vend vraiment » : par article et par vendeur (RG-26). */
export function PricesBlock({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports.prix");
  const tTarif = useTranslations("rapports.ventes.tarifs");
  const report = usePricesReport(period);
  const [all, setAll] = useState(false);
  const rows = report.data?.lignes ?? [];
  return (
    <Panel title={t("titre")}>
      {rows.length === 0 ? (
        <Empty>{t("aucun")}</Empty>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {(all ? rows : rows.slice(0, SHOWN)).map((row) => (
              <ListRow
                key={`${row.productId}|${row.libelle}|${row.tarif ?? "-"}|${row.vendeurId}`}
                label={`${row.nom} · ${row.libelle}`}
                sub={[
                  row.tarif === null ? null : tTarif(row.tarif),
                  row.vendeur,
                  row.prixBas === row.prixHaut
                    ? null
                    : t("fourchette", {
                        bas: formatGNF(row.prixBas),
                        haut: formatGNF(row.prixHaut),
                      }),
                ]
                  .filter((part) => part !== null)
                  .join(" · ")}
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
