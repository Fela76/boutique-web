"use client";

import { useTranslations } from "next-intl";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { formatDate, formatGNF, formatQuantity } from "@/lib/format";
import { useStockReport } from "../api/queries";
import type { PeriodQuery } from "../api/schemas";
import { Block, Loading, Rows } from "./parts";

/** Valeur du stock au coût de revient, pertes par motif sur la période, produits qui dorment. */
export function StockSection({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports.stock");
  const tMotifs = useTranslations("rapports.motifs");
  const report = useStockReport(period);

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
        label={t("valeur")}
        value={formatGNF(data.valeur)}
        hint={t("produits", { count: data.produits })}
      />
      <Block title={t("pertes", { total: formatGNF(data.totalPertes) })}>
        <Rows
          empty={t("aucunePerte")}
          rows={data.pertes.map((p) => ({
            key: p.motif,
            label: tMotifs.has(p.motif) ? tMotifs(p.motif) : p.motif,
            sub: t("mouvements", {
              count: p.mouvements,
              quantite: formatQuantity(p.quantite),
            }),
            value: formatGNF(p.valeur),
          }))}
        />
      </Block>
      <Block title={t("dorment", { jours: data.jours })}>
        <Rows
          empty={t("aucunDort")}
          rows={data.dorment.map((p) => ({
            key: p.productId,
            label: p.nom,
            sub:
              p.derniereVente === null
                ? t("jamaisVendu", { stock: formatQuantity(p.stock) })
                : t("derniereVente", {
                    stock: formatQuantity(p.stock),
                    date: formatDate(p.derniereVente),
                  }),
            value: formatGNF(p.valeur),
          }))}
        />
      </Block>
    </div>
  );
}
