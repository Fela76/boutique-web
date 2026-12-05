"use client";

import { Download, FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import type { PeriodQuery } from "../api/schemas";
import { Panel } from "./parts";

const REPORTS = [
  ["ventes", "sales"],
  ["stock", "stock"],
  ["depenses", "expenses"],
  ["dettes", "debts"],
] as const;

type Report = (typeof REPORTS)[number][0];

/** Lien de téléchargement d'un rapport (RAP-05) ; les dettes n'ont pas de période. */
export function exportHref(
  report: Report,
  format: "pdf" | "xlsx",
  period: PeriodQuery,
): string {
  const endpoint = REPORTS.find(([key]) => key === report)?.[1] ?? "sales";
  const params = new URLSearchParams({ format });
  if (report !== "dettes") {
    params.set("from", period.from);
    params.set("to", period.to);
  }
  return `/api/reports/${endpoint}?${params.toString()}`;
}

/** Le bouton « PDF » de l'en-tête : le rapport des ventes de la période. */
export function PdfButton({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports.export");
  return (
    <a
      href={exportHref("ventes", "pdf", period)}
      download="rapport-ventes.pdf"
      aria-label={t("pdf")}
      className="press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground"
    >
      <Download className="size-4" aria-hidden />
      PDF
    </a>
  );
}

/** Tous les exports de la période : un PDF et un Excel par rapport. */
export function ExportPanel({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports");
  const link =
    "press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border-strong px-3.5 text-sm font-semibold hover:bg-muted";
  return (
    <Panel title={t("exports")}>
      <ul className="divide-y divide-border">
        {REPORTS.map(([key]) => (
          <li key={key} className="flex items-center justify-between gap-3 py-2">
            <span className="font-semibold">{t(`sections.${key}`)}</span>
            <span className="flex gap-2">
              <a
                className={link}
                href={exportHref(key, "pdf", period)}
                download={`rapport-${key}.pdf`}
                aria-label={`${t("export.pdf")} · ${t(`sections.${key}`)}`}
              >
                <FileText className="size-4" aria-hidden />
                PDF
              </a>
              <a
                className={link}
                href={exportHref(key, "xlsx", period)}
                download={`rapport-${key}.xlsx`}
                aria-label={`${t("export.excel")} · ${t(`sections.${key}`)}`}
              >
                <Download className="size-4" aria-hidden />
                Excel
              </a>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
