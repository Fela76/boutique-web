"use client";

import { AlertTriangle, Boxes, ClipboardCheck, Hourglass } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { Card, CardTitle } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatDateTime, formatGNF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDashboard } from "../api/useDashboard";

/**
 * Accueil de l'administrateur (RAP-01) : ce qui s'est vendu et encaissé aujourd'hui, le bénéfice
 * estimé, ce qu'il faut surveiller (stock, péremptions, ventes à vérifier) et les dernières ventes.
 * Le vendeur n'a pas d'accueil : il arrive sur la vente.
 */
export function AccueilScreen() {
  const t = useTranslations("accueil");
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const isSeller = user !== undefined && !can(user, "reports.read");
  const dashboard = useDashboard(user !== undefined && !isSeller);

  useEffect(() => {
    if (isSeller) router.replace("/vente");
  }, [isSeller, router]);

  if (isSeller) return null;
  const data = dashboard.data;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold leading-tight">
          {t("bonjour", { nom: user?.nom ?? "" })}
        </h1>
        <ConnectionIndicator />
      </div>

      {dashboard.isError ? (
        <p role="alert" className="text-destructive">
          {t("erreur")}
        </p>
      ) : data === undefined ? (
        <div
          role="status"
          aria-label={t("chargement")}
          className="h-40 animate-pulse rounded-card bg-muted"
        />
      ) : (
        <>
          <SummaryCard
            label={t("ventesDuJour")}
            value={formatGNF(data.ventes.total)}
            hint={t("nombreVentes", { count: data.ventes.nombre })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Figure
              label={t("encaisse")}
              value={formatGNF(data.encaisse)}
              hint={t("dontRemboursements", { montant: formatGNF(data.remboursements) })}
            />
            <Figure
              label={t("benefice")}
              value={formatGNF(data.beneficeEstime)}
              hint={t("beneficeNote")}
            />
            <Figure label={t("credit")} value={formatGNF(data.ventes.credit)} />
            <Figure label={t("depenses")} value={formatGNF(data.depenses)} />
          </div>

          <Card className="flex flex-col gap-1 p-4">
            <CardTitle>{t("aSurveiller")}</CardTitle>
            <Watch
              href="/stock/a-commander"
              icon={<Boxes className="size-5" aria-hidden />}
              label={t("stockFaible")}
              count={data.aSurveiller.stockFaible}
            />
            <Watch
              href="/stock/a-commander"
              icon={<AlertTriangle className="size-5" aria-hidden />}
              label={t("epuises")}
              count={data.aSurveiller.epuises}
            />
            <Watch
              href="/stock"
              icon={<Hourglass className="size-5" aria-hidden />}
              label={t("bientotPerimes")}
              count={data.aSurveiller.bientotPerimes}
            />
            <Watch
              href="/ventes/a-verifier"
              icon={<ClipboardCheck className="size-5" aria-hidden />}
              label={t("ventesAVerifier")}
              count={data.aSurveiller.ventesAVerifier}
            />
          </Card>

          <section aria-labelledby="dernieres-titre" className="flex flex-col gap-2">
            <h2 id="dernieres-titre" className="text-lg font-semibold">
              {t("dernieresVentes")}
            </h2>
            {data.dernieresVentes.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("aucuneVente")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {data.dernieresVentes.map((sale) => (
                  <li key={sale.id}>
                    <Link
                      href={`/ventes/${sale.id}`}
                      className="flex min-h-14 items-center justify-between gap-3 py-2"
                    >
                      <span>
                        <span className="block font-semibold">{sale.numero}</span>
                        <span className="text-sm text-muted-foreground">
                          {formatDateTime(sale.occurredAt)}
                        </span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <span className="font-bold tabular-nums">
                          {formatGNF(sale.total)}
                        </span>
                        {sale.statut === "ANNULEE" ? (
                          <StatusBadge tone="danger">{t("annulee")}</StatusBadge>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="flex flex-col gap-1 p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
      {hint !== undefined ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </Card>
  );
}

function Watch({
  href,
  icon,
  label,
  count,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  count: number;
}) {
  return (
    <Link href={href} className="flex min-h-12 items-center gap-3 rounded-md py-1">
      <span className={cn("text-muted-foreground", count > 0 && "text-warning")}>
        {icon}
      </span>
      <span className="flex-1">{label}</span>
      <StatusBadge tone={count > 0 ? "warning" : "success"}>{count}</StatusBadge>
    </Link>
  );
}
