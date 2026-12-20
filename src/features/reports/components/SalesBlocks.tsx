"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatGNF, formatQuantity } from "@/lib/format";
import {
  useDebtsReport,
  useExpensesReport,
  useSalesReport,
  useTopProducts,
} from "../api/queries";
import type { PeriodQuery, SalesReport } from "../api/schemas";
import { PricesBlock } from "./PricesBlock";
import { BarRow, Empty, ListRow, Loading, Panel, StatTile } from "./parts";

const METHOD_BARS: Record<string, string> = {
  ESPECES: "bg-primary",
  ORANGE_MONEY: "bg-brand-orange-money",
  MTN_MOMO: "bg-brand-mtn",
};

/**
 * Chiffres de la période : ventes, encaissé, dépenses, dettes ; puis le détail par moyen de
 * paiement, par vendeur et les meilleures ventes (RAP-02, RAP-03, RAP-04).
 */
export function SalesBlocks({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports.ventes");
  const tStats = useTranslations("rapports.chiffres");
  const tPay = useTranslations("paiement");
  const report = useSalesReport(period);
  const expenses = useExpensesReport(period);
  const debts = useDebtsReport();

  if (report.isError) {
    return (
      <p role="alert" className="text-destructive">
        {t("erreur")}
      </p>
    );
  }
  if (report.data === undefined) return <Loading label={t("chargement")} />;
  const data = report.data;
  const methods = [
    ...data.parMoyen.map((m) => ({
      key: m.moyen,
      label: tPay(`moyens.${m.moyen}`),
      montant: m.montant,
      bar: METHOD_BARS[m.moyen] ?? "bg-primary",
    })),
    ...(data.credit > 0
      ? [
          {
            key: "CREDIT",
            label: t("creditLigne"),
            montant: data.credit,
            bar: "bg-destructive",
          },
        ]
      : []),
  ];
  const methodsTotal = methods.reduce((sum, m) => sum + m.montant, 0);

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <StatTile
          label={tStats("ventes")}
          value={formatGNF(data.total)}
          hint={t("nombre", { count: data.nombre })}
        />
        <StatTile label={t("encaisse")} value={formatGNF(data.encaisse)} />
        <StatTile
          label={tStats("depenses")}
          value={formatGNF(expenses.data?.total ?? 0)}
        />
        <StatTile
          label={tStats("dettes")}
          value={formatGNF(debts.data?.totalDette ?? 0)}
        />
      </div>

      <Panel title={t("parMoyen")}>
        {methods.length === 0 ? (
          <Empty>{t("aucune")}</Empty>
        ) : (
          <ul>
            {methods.map((m) => (
              <BarRow
                key={m.key}
                label={m.label}
                value={formatGNF(m.montant)}
                share={methodsTotal > 0 ? m.montant / methodsTotal : 0}
                barClassName={m.bar}
              />
            ))}
          </ul>
        )}
      </Panel>

      <TarifPanel parTarif={data.parTarif} />

      <Panel title={t("parVendeur")}>
        {data.parVendeur.length === 0 ? (
          <Empty>{t("aucune")}</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {data.parVendeur.map((s) => (
              <ListRow
                key={s.vendeurId}
                label={s.vendeur}
                sub={t("nombre", { count: s.nombre })}
                value={formatGNF(s.total)}
              />
            ))}
          </ul>
        )}
      </Panel>

      <TopProducts period={period} />
      <PricesBlock period={period} />
    </>
  );
}

/** Détail, gros, et les ventes d'avant les tarifs : ce qui se vend à quel tarif. */
function TarifPanel({ parTarif }: { parTarif: SalesReport["parTarif"] }) {
  const t = useTranslations("rapports.ventes");
  const total = parTarif.reduce((sum, row) => sum + row.montant, 0);
  const bars = {
    DETAIL: "bg-primary",
    GROS: "bg-brand-mtn",
    NON_CLASSE: "bg-border-strong",
  };
  return (
    <Panel title={t("parTarif")}>
      {total === 0 ? (
        <Empty>{t("aucune")}</Empty>
      ) : (
        <ul>
          {parTarif.map((row) => (
            <BarRow
              key={row.tarif ?? "NON_CLASSE"}
              label={t(`tarifs.${row.tarif ?? "NON_CLASSE"}`)}
              value={formatGNF(row.montant)}
              share={row.montant / total}
              barClassName={bars[row.tarif ?? "NON_CLASSE"]}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function TopProducts({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports.ventes");
  const [by, setBy] = useState<"montant" | "quantite">("montant");
  const top = useTopProducts(period, by);
  const products = (top.data?.produits ?? []).slice(0, 5);
  return (
    <Panel
      title={t("meilleures")}
      aside={
        <div role="radiogroup" aria-label={t("classerPar")} className="flex gap-1.5">
          {(["montant", "quantite"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={by === value}
              onClick={() => setBy(value)}
              className={`press min-h-8 rounded-full px-3 text-sm font-semibold ${
                by === value ? "bg-primary text-primary-foreground" : "bg-muted"
              }`}
            >
              {value === "montant" ? t("parMontant") : t("parQuantite")}
            </button>
          ))}
        </div>
      }
    >
      {products.length === 0 ? (
        <Empty>{t("aucune")}</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {products.map((p, index) => (
            <ListRow
              key={p.productId}
              lead={<span className="w-4 text-sm text-subtle">{index + 1}</span>}
              label={p.nom}
              sub={t("vendus", { quantite: formatQuantity(p.quantite) })}
              value={formatGNF(p.montant)}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}
