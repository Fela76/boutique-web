"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { formatDate, formatGNF, formatQuantity } from "@/lib/format";
import { useSalesReport, useTopProducts } from "../api/queries";
import type { PeriodQuery } from "../api/schemas";
import { Block, Figure, Loading, Rows } from "./parts";

/** Ventes et encaissements de la période (RAP-02) et meilleures ventes (RAP-03). */
export function SalesSection({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports.ventes");
  const tPay = useTranslations("paiement");
  const [by, setBy] = useState<"montant" | "quantite">("montant");
  const report = useSalesReport(period);
  const top = useTopProducts(period, by);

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
      <div className="grid grid-cols-2 gap-3">
        <Figure label={t("encaisse")} value={formatGNF(data.encaisse)} />
        <Figure label={t("credit")} value={formatGNF(data.credit)} />
        <Figure label={t("remises")} value={formatGNF(data.remises)} />
        <Figure label={t("marge")} value={formatGNF(data.marge)} hint={t("margeNote")} />
      </div>

      <Block title={t("parMoyen")}>
        <Rows
          empty={t("aucune")}
          rows={data.parMoyen.map((m) => ({
            key: m.moyen,
            label: tPay(`moyens.${m.moyen}`),
            value: formatGNF(m.montant),
          }))}
        />
      </Block>
      <Block title={t("parVendeur")}>
        <Rows
          empty={t("aucune")}
          rows={data.parVendeur.map((s) => ({
            key: s.vendeurId,
            label: s.vendeur,
            sub: t("nombre", { count: s.nombre }),
            value: formatGNF(s.total),
          }))}
        />
      </Block>
      <Block title={t("parJour")}>
        <Rows
          empty={t("aucune")}
          rows={data.parJour.map((d) => ({
            key: d.date,
            label: formatDate(d.date),
            sub: t("nombre", { count: d.nombre }),
            value: formatGNF(d.total),
          }))}
        />
      </Block>

      <Block title={t("meilleures")}>
        <ChoiceChips
          label={t("classerPar")}
          options={[
            { value: "montant", label: t("parMontant") },
            { value: "quantite", label: t("parQuantite") },
          ]}
          value={by}
          onChange={setBy}
        />
        <Rows
          empty={t("aucune")}
          rows={(top.data?.produits ?? []).map((p, index) => ({
            key: p.productId,
            label: `${index + 1}. ${p.nom}`,
            sub: t("vendus", { quantite: formatQuantity(p.quantite) }),
            value: formatGNF(p.montant),
          }))}
        />
      </Block>
    </div>
  );
}
