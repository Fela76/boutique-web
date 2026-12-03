"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { formatGNF } from "@/lib/format";
import { useDebtsReport } from "../api/queries";
import { Block, Loading, Rows } from "./parts";

/** Ce que doivent les clients, et les plus gros débiteurs (RAP-04). */
export function DebtsSection() {
  const t = useTranslations("rapports.dettes");
  const report = useDebtsReport();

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
        value={formatGNF(data.totalDette)}
        hint={t("clients", { count: data.avecDette })}
      />
      <Block title={t("plusGros")}>
        <Rows
          empty={t("aucune")}
          rows={data.clients.map((c) => ({
            key: c.id,
            label: (
              <Link href={`/clients/${c.id}`} className="underline">
                {c.nom}
              </Link>
            ),
            ...(c.telephone !== null ? { sub: c.telephone } : {}),
            value: formatGNF(c.dette),
          }))}
        />
      </Block>
    </div>
  );
}
