"use client";

import { ClipboardCheck, Package, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatGNF, formatTime } from "@/lib/format";
import type { Dashboard } from "../api/schemas";
import { SaleMark, WatchRow } from "./AccueilParts";

const SECTION = "flex flex-col gap-2";
/** Liste encadrée aux lignes séparées, comme sur l'écran « Plus ». */
const LIST =
  "divide-y divide-border rounded-card border border-border bg-card px-4 shadow-card";

/** « À surveiller » et « Dernières ventes » : côte à côte sur ordinateur. */
export function DayLists({ data }: { data: Dashboard }) {
  const t = useTranslations("accueil");
  const tp = useTranslations("paiement");
  const toCheck = data.aSurveiller.ventesAVerifier;
  return (
    <div className="grid grid-cols-1 gap-6 md:gap-5 xl:grid-cols-2 xl:gap-4">
      <section className={SECTION}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold">{t("aSurveiller")}</h2>
          <Link href="/stock" className="text-sm font-semibold text-primary">
            {t("voirLeStock")}
          </Link>
        </div>
        <div className={LIST}>
          <WatchRow
            href="/stock/a-commander"
            icon={<TriangleAlert className="size-6" />}
            label={t("stockFaible")}
            note={t("stockFaibleNote", { count: data.aSurveiller.stockFaible })}
            highlighted={false}
          />
          <WatchRow
            href="/stock/a-commander"
            icon={<Package className="size-6" />}
            label={t("epuises")}
            note={t("epuisesNote", { count: data.aSurveiller.epuises })}
            highlighted={false}
            tone="danger"
          />
          <WatchRow
            href="/ventes/a-verifier"
            icon={<ClipboardCheck className="size-6" />}
            label={t("ventesAVerifier")}
            note={t("ventesAVerifierNote", { count: toCheck })}
            highlighted={toCheck > 0}
          />
        </div>
      </section>

      <section className={SECTION}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold">{t("dernieresVentes")}</h2>
          <Link href="/ventes" className="text-sm font-semibold text-primary">
            {t("toutVoir")}
          </Link>
        </div>
        {data.dernieresVentes.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">{t("aucuneVente")}</p>
        ) : (
          <ul className={LIST}>
            {data.dernieresVentes.map((sale) => (
              <li key={sale.id}>
                <Link
                  href={`/ventes/${sale.id}`}
                  className="press flex min-h-16 items-center gap-3.5 py-3"
                >
                  <SaleMark cancelled={sale.statut === "ANNULEE"} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold tabular-nums">
                      {formatGNF(sale.total)}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {[
                        formatTime(sale.occurredAt),
                        sale.clientNom ?? null,
                        sale.moyen === null || sale.moyen === undefined
                          ? null
                          : tp(`moyens.${sale.moyen}`),
                      ]
                        .filter((part) => part !== null)
                        .join(" · ")}
                    </span>
                  </span>
                  {sale.statut === "ANNULEE" ? (
                    <StatusBadge tone="danger">{t("annulee")}</StatusBadge>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
