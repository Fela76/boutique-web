"use client";

import { useTranslations } from "next-intl";
import { formatDate, formatGNF, formatQuantity } from "@/lib/format";
import { useSalesReport, useStockReport } from "../api/queries";
import type { PeriodQuery } from "../api/schemas";
import { BarRow, Empty, ListRow, Loading, Panel, StatTile } from "./parts";

const percent = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Valeur du stock, marge réelle, pertes par motif et produits qui dorment (RAP-04). */
export function StockBlocks({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports.stock");
  const tMotifs = useTranslations("rapports.motifs");
  const report = useStockReport(period);
  const sales = useSalesReport(period);

  if (report.isError) {
    return (
      <p role="alert" className="text-destructive">
        {t("erreur")}
      </p>
    );
  }
  if (report.data === undefined) return <Loading label={t("chargement")} />;
  const data = report.data;
  const margin = sales.data?.marge ?? 0;
  const revenue = sales.data?.total ?? 0;
  const maxLoss = Math.max(1, ...data.pertes.map((p) => p.valeur));

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <StatTile label={t("valeur")} value={formatGNF(data.valeur)} />
        <StatTile
          label={t("margeReelle")}
          value={`${percent.format(revenue > 0 ? (margin / revenue) * 100 : 0)} %`}
          hint={formatGNF(margin)}
          tone="success"
        />
      </div>

      <Panel
        title={t("pertesTitre")}
        aside={
          <span className="text-[15px] font-bold tabular-nums text-destructive">
            {formatGNF(data.totalPertes)}
          </span>
        }
      >
        {data.pertes.length === 0 ? (
          <Empty>{t("aucunePerte")}</Empty>
        ) : (
          <ul>
            {data.pertes.map((p) => (
              <BarRow
                key={p.motif}
                label={tMotifs.has(p.motif) ? tMotifs(p.motif) : p.motif}
                value={formatGNF(p.valeur)}
                share={p.valeur / maxLoss}
                barClassName="bg-destructive"
              />
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={t("dormentTitre")}>
        {data.dorment.length === 0 ? (
          <Empty>{t("aucunDort")}</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {data.dorment.map((p) => (
              <ListRow
                key={p.productId}
                label={p.nom}
                sub={
                  p.derniereVente === null
                    ? t("jamaisVendu", { stock: formatQuantity(p.stock) })
                    : t("derniereVente", {
                        stock: formatQuantity(p.stock),
                        date: formatDate(p.derniereVente),
                      })
                }
                value={formatGNF(p.valeur)}
              />
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          {t("dorment", { jours: data.jours })}
        </p>
      </Panel>
    </>
  );
}
