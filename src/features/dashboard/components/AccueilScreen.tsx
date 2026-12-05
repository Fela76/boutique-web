"use client";

import {
  Bell,
  ClipboardCheck,
  History,
  Menu,
  Package,
  ShoppingBag,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { StatCard } from "@/components/shared/StatCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatGNF, formatTime, hourInConakry } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDashboard } from "../api/useDashboard";
import { SaleMark, WatchRow } from "./AccueilParts";

/** Une partie de la feuille claire : à plat sur téléphone, en carte sur ordinateur. */
const SECTION =
  "flex flex-col gap-1 xl:rounded-card xl:border xl:border-border xl:bg-card xl:p-4 xl:shadow-card";

/** Initiales pour l'avatar : « Fodé Camara » → « FC ». */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word !== "")
    .slice(0, 2)
    .map((word) => word.slice(0, 1).toUpperCase())
    .join("");
}

/**
 * Accueil de l'administrateur (RAP-01) : partie haute bleu nuit (ventes du jour, chiffres clés,
 * actions rapides), partie basse sur panneau clair (à surveiller, dernières ventes). Le vendeur
 * n'a pas d'accueil : il arrive sur la vente.
 */
export function AccueilScreen() {
  const t = useTranslations("accueil");
  const tp = useTranslations("paiement");
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const isSeller = user !== undefined && !can(user, "reports.read");
  const dashboard = useDashboard(user !== undefined && !isSeller);

  useEffect(() => {
    if (isSeller) router.replace("/vente");
  }, [isSeller, router]);

  if (isSeller) return null;
  const data = dashboard.data;
  const fullName = user?.nom ?? "";
  const firstName = fullName.split(/\s+/)[0] ?? "";
  const toCheck = data?.aSurveiller.ventesAVerifier ?? 0;
  const greeting = hourInConakry(new Date()) < 17 ? "salutationMatin" : "salutationSoir";

  return (
    <div className="animate-screen">
      <section className="hero-surface px-4 pb-14 pt-4 text-white md:px-8 xl:px-[max(40px,calc((100%-1040px)/2))] xl:pt-8">
        <div className="relative flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/plus"
              aria-label={t("menu")}
              className="press -ml-2 flex size-11 items-center justify-center text-accent md:hidden"
            >
              <Menu className="size-6" aria-hidden />
            </Link>
            <p className="max-md:hidden text-[15px] font-bold md:max-w-24 xl:max-w-none">
              {t("tableauDeBord")}
            </p>
            <div className="flex items-center gap-2">
              <Link
                href="/ventes/a-verifier"
                aria-label={t("notifications", { count: toCheck })}
                className="press relative flex size-11 items-center justify-center rounded-full bg-white/10"
              >
                <Bell className="size-5" aria-hidden />
                {toCheck > 0 ? (
                  <span
                    aria-hidden
                    className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-background"
                  >
                    {toCheck}
                  </span>
                ) : null}
              </Link>
              <Link
                href="/reglages"
                aria-label={t("monCompte")}
                className="press flex size-11 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-accent-foreground"
              >
                {initials(fullName)}
              </Link>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sidebar-foreground">
              {t(greeting, { nom: firstName })}
            </p>
            <h1 className="mt-1 text-[34px] font-extrabold leading-tight tracking-[-0.03em] xl:text-[46px]">
              <span className="text-accent">{t("titreAccent")}</span> {t("titreSuite")}
            </h1>
            {data !== undefined ? (
              <p className="mt-1 text-sm text-sidebar-foreground">
                {t("nombreVentes", { count: data.ventes.nombre })}
              </p>
            ) : null}
          </div>

          {dashboard.isError ? (
            <p role="alert" className="font-semibold text-accent">
              {t("erreur")}
            </p>
          ) : data === undefined ? (
            <div
              role="status"
              aria-label={t("chargement")}
              className="h-24 animate-pulse rounded-[18px] bg-white/10"
            />
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                <StatCard
                  tone="onNavy"
                  label={t("statVentes")}
                  value={formatGNF(data.ventes.total)}
                />
                <StatCard
                  tone="onNavy"
                  label={t("encaisse")}
                  value={formatGNF(data.encaisse)}
                />
                <StatCard
                  tone="onNavy"
                  highlight
                  label={t("benefice")}
                  value={formatGNF(data.beneficeEstime)}
                />
              </div>
            </>
          )}

          <div>
            <h2 className="mb-2.5 text-[17px] font-extrabold">{t("actionsRapides")}</h2>
            <div className="grid grid-cols-2 gap-3">
              <QuickAction
                href="/vente"
                icon={<ShoppingBag className="size-5" aria-hidden />}
                title={t("vendre")}
                note={t("vendreNote")}
                primary
              />
              <QuickAction
                href="/ventes/historique"
                icon={<History className="size-5" aria-hidden />}
                title={t("historique")}
                note={t("historiqueNote")}
              />
            </div>
          </div>
        </div>
      </section>

      {data !== undefined ? (
        <div className="relative -mt-8 rounded-t-[32px] bg-background px-4 pb-28 pt-6 md:px-6 md:pb-24 xl:px-[max(32px,calc((100%-1040px)/2))]">
          <span
            aria-hidden
            className="absolute left-1/2 top-2.5 h-1 w-10 -translate-x-1/2 rounded-full bg-border-strong md:hidden"
          />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:gap-4">
            <section className={SECTION}>
              <div className="mb-1 flex items-center justify-between gap-3">
                <h2 className="text-xl font-bold">{t("aSurveiller")}</h2>
                <Link href="/stock" className="text-[13px] font-semibold text-primary">
                  {t("voirLeStock")}
                </Link>
              </div>
              <WatchRow
                href="/stock/a-commander"
                icon={<TriangleAlert className="size-5" />}
                label={t("stockFaible")}
                note={t("stockFaibleNote", { count: data.aSurveiller.stockFaible })}
                highlighted={false}
              />
              <WatchRow
                href="/stock/a-commander"
                icon={<Package className="size-5" />}
                label={t("epuises")}
                note={t("epuisesNote", { count: data.aSurveiller.epuises })}
                highlighted={false}
                tone="danger"
              />
              <WatchRow
                href="/ventes/a-verifier"
                icon={<ClipboardCheck className="size-5" />}
                label={t("ventesAVerifier")}
                note={t("ventesAVerifierNote", { count: toCheck })}
                highlighted={toCheck > 0}
              />
            </section>

            <section className={SECTION}>
              <div className="mb-1 flex items-center justify-between gap-3">
                <h2 className="text-xl font-bold">{t("dernieresVentes")}</h2>
                <Link href="/ventes" className="text-[13px] font-semibold text-primary">
                  {t("toutVoir")}
                </Link>
              </div>
              {data.dernieresVentes.length === 0 ? (
                <p className="py-2 text-sm text-muted-foreground">{t("aucuneVente")}</p>
              ) : (
                <ul>
                  {data.dernieresVentes.map((sale) => (
                    <li key={sale.id}>
                      <Link
                        href={`/ventes/${sale.id}`}
                        className="press flex min-h-14 items-center gap-3 rounded-2xl px-2.5 py-2"
                      >
                        <SaleMark cancelled={sale.statut === "ANNULEE"} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold tabular-nums">
                            {formatGNF(sale.total)}
                          </span>
                          <span className="block truncate text-[13px] text-muted-foreground">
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
        </div>
      ) : null}
    </div>
  );
}

function QuickAction({
  href,
  icon,
  title,
  note,
  primary = false,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  note: string;
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "press flex min-h-[120px] flex-col justify-between rounded-[22px] p-4",
        primary
          ? "bg-accent text-accent-foreground"
          : "border border-white/20 text-white",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-10 items-center justify-center rounded-full",
          primary ? "bg-black/10" : "bg-white/10 text-accent",
        )}
      >
        {icon}
      </span>
      <span>
        <span className="block text-[17px] font-extrabold">{title}</span>
        <span
          className={cn(
            "block text-xs",
            primary ? "text-accent-foreground/70" : "text-sidebar-foreground",
          )}
        >
          {note}
        </span>
      </span>
    </Link>
  );
}
