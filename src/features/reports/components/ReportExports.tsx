"use client";

import { Download, FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useToast } from "@/components/shared/Toast";
import { fetchFile, saveFile } from "@/lib/api/download";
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

/**
 * Un bouton d'export : le fichier est demandé, puis enregistré. Un PDF s'ouvre aussi dans un nouvel
 * onglet pour qu'on le voie tout de suite ; un message dit ce qui s'est passé (dans une fenêtre
 * d'application, un simple lien de téléchargement ne montrait rien).
 */
function ExportButton({
  href,
  filename,
  label,
  className,
  children,
}: {
  href: string;
  filename: string;
  label: string;
  className: string;
  children: ReactNode;
}) {
  const t = useTranslations("rapports.export");
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function run(): Promise<void> {
    if (busy) return;
    setBusy(true);
    // Ouvert tout de suite, pendant le clic : sinon le navigateur bloque la fenêtre.
    const viewer = filename.endsWith(".pdf") ? window.open("", "_blank") : null;
    const blob = await fetchFile(href);
    if (blob === null) {
      viewer?.close();
      toast.show(t("echec"), "error");
    } else {
      if (viewer !== null) viewer.location.href = URL.createObjectURL(blob);
      saveFile(blob, filename);
      toast.show(t("telecharge", { nom: filename }));
    }
    setBusy(false);
  }

  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={busy}
      disabled={busy}
      onClick={() => void run()}
      className={className}
    >
      {children}
    </button>
  );
}

/** Le bouton « PDF » de l'en-tête : le rapport des ventes de la période. */
export function PdfButton({ period }: { period: PeriodQuery }) {
  const t = useTranslations("rapports.export");
  return (
    <ExportButton
      href={exportHref("ventes", "pdf", period)}
      filename="rapport-ventes.pdf"
      label={t("pdf")}
      className="press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60"
    >
      <Download className="size-4" aria-hidden />
      PDF
    </ExportButton>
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
              <ExportButton
                className={link}
                href={exportHref(key, "pdf", period)}
                filename={`rapport-${key}.pdf`}
                label={`${t("export.pdf")} · ${t(`sections.${key}`)}`}
              >
                <FileText className="size-4" aria-hidden />
                PDF
              </ExportButton>
              <ExportButton
                className={link}
                href={exportHref(key, "xlsx", period)}
                filename={`rapport-${key}.xlsx`}
                label={`${t("export.excel")} · ${t(`sections.${key}`)}`}
              >
                <Download className="size-4" aria-hidden />
                Excel
              </ExportButton>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
