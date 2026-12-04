"use client";

import { Download, FileUp } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { FormError } from "@/components/shared/FormError";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { isApiError } from "@/lib/api/errors";
import { useImportProducts } from "../api/queries";
import type { ImportReport } from "../api/schemas";

const TEMPLATE_URL = "/api/products/import/template";
const ACCEPT =
  ".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Import de produits depuis un fichier CSV ou Excel (PRD-07). On vérifie d'abord
 * (simulation : rien n'est enregistré), puis on importe. Les lignes en erreur
 * sont listées et n'empêchent pas les autres.
 */
export function ImportScreen() {
  const t = useTranslations("produits.import");
  const tErreurs = useTranslations("erreurs");
  const importProducts = useImportProducts();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  function choose(next: File | null): void {
    setFile(next);
    setReport(null);
    setProblem(null);
  }

  function run(simulation: boolean): void {
    if (file === null) return;
    setProblem(null);
    importProducts.mutate(
      { file, simulation },
      {
        onSuccess: setReport,
        onError: (error) =>
          // Les messages de l'API sur le fichier lui-même (colonne manquante, trop gros…) sont écrits pour l'utilisateur.
          setProblem(
            isApiError(error) && error.status >= 400 && error.status < 500
              ? error.message
              : tErreurs("generique"),
          ),
      },
    );
  }

  const done = report !== null && !report.simulation;
  const canImport = report !== null && report.simulation && report.valides > 0;

  return (
    <>
      <ScreenHeader title={t("titre")} backHref="/produits" />
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-3">
          <CardTitle>{t("etape1")}</CardTitle>
          <p className="text-sm text-muted-foreground">{t("aideColonnes")}</p>
          <a
            href={TEMPLATE_URL}
            download
            className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-border-strong bg-card px-4 font-medium hover:bg-muted"
          >
            <Download className="size-4" aria-hidden />
            {t("modele")}
          </a>
        </Card>

        <Card className="flex flex-col gap-3">
          <CardTitle>{t("etape2")}</CardTitle>
          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            aria-label={t("fichier")}
            className="sr-only"
            onChange={(event) => choose(event.target.files?.[0] ?? null)}
          />
          <Button type="button" variant="outline" onClick={() => input.current?.click()}>
            <FileUp className="size-4" aria-hidden />
            {file === null ? t("choisir") : t("changer")}
          </Button>
          {file !== null ? (
            <p className="truncate text-sm font-semibold">{file.name}</p>
          ) : null}
          <FormError message={problem} />
          <Button
            type="button"
            size="lg"
            disabled={file === null || importProducts.isPending}
            onClick={() => run(true)}
          >
            {importProducts.isPending ? t("encours") : t("verifier")}
          </Button>
        </Card>

        {report !== null ? <ReportCard report={report} /> : null}

        {canImport ? (
          <Button
            type="button"
            size="lg"
            disabled={importProducts.isPending}
            onClick={() => run(false)}
          >
            {t("importer", { count: report.valides })}
          </Button>
        ) : null}
        {done ? (
          <Link
            href="/produits"
            className="flex min-h-14 items-center justify-center rounded-full bg-primary px-6 text-lg font-medium text-primary-foreground"
          >
            {t("voirProduits")}
          </Link>
        ) : null}
      </div>
    </>
  );
}

function ReportCard({ report }: { report: ImportReport }) {
  const t = useTranslations("produits.import");
  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={t("rapport")}>
      <div className="flex flex-wrap items-center gap-2">
        <CardTitle>
          {report.simulation ? t("resultatVerification") : t("resultatImport")}
        </CardTitle>
        <StatusBadge tone={report.simulation ? "neutral" : "success"}>
          {report.simulation ? t("simulation") : t("termine")}
        </StatusBadge>
      </div>
      <p>
        {report.simulation
          ? t("resumeSimulation", { valides: report.valides, lignes: report.lignes })
          : t("resumeImport", { importes: report.importes, lignes: report.lignes })}
      </p>
      {report.erreurs.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-destructive">
            {t("lignesRefusees", { count: report.erreurs.length })}
          </h3>
          <ul className="divide-y divide-border rounded-card border border-border bg-card px-3 shadow-card">
            {report.erreurs.map((error) => (
              <li key={error.ligne} className="flex flex-col gap-0.5 px-3 py-2 text-sm">
                <span className="font-semibold">
                  {t("ligne", { numero: error.ligne })}
                  {error.produit !== null ? ` · ${error.produit}` : ""}
                </span>
                <span className="text-muted-foreground">{error.message}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
