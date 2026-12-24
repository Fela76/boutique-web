"use client";

import { BoutiqueLogo } from "@/components/layout/BoutiqueLogo";
import { useBoutiqueBrand } from "@/lib/brand/boutique-brand";
import {
  Banknote,
  History,
  PackagePlus,
  ShoppingBag,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatGNF } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DayDashboard } from "../lib/offline-dashboard";
import { DayLists } from "./DayLists";

const ACTION =
  "press flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold";

/**
 * Tableau de bord de la tablette et de l'ordinateur : titre et actions, quatre
 * chiffres du jour en cartes, puis les listes. Le téléphone garde son accueil.
 */
export function AccueilDesktop({
  greeting,
  data,
  failed,
  stock,
}: {
  greeting: string;
  data: DayDashboard | undefined;
  failed: boolean;
  /** Carte « Stock » fournie par la page. */
  stock?: ReactNode;
}) {
  const t = useTranslations("accueil");
  const brand = useBoutiqueBrand();
  const user = useCurrentUser().data;
  return (
    <div className="animate-screen mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-6 py-6 pb-24 xl:px-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          {brand !== null ? (
            <BoutiqueLogo logoUrl={brand.logoUrl} className="size-14" />
          ) : null}
          <div>
            <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.025em]">
              {brand?.nom ?? t("tableauDeBord")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {greeting}
              {data === undefined
                ? null
                : ` · ${t("nombreVentes", { count: data.ventes.nombre })}`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {can(user, "products.quick-create") ? (
            <Link
              href="/produits/ajouter"
              className={cn(ACTION, "bg-accent text-accent-foreground")}
            >
              <PackagePlus className="size-5" aria-hidden />
              {t("ajouterProduit")}
            </Link>
          ) : null}
          <Link
            href="/ventes/historique"
            className={cn(ACTION, "border border-border-strong bg-card")}
          >
            <History className="size-5" aria-hidden />
            {t("historique")}
          </Link>
          <Link
            href="/vente"
            className={cn(ACTION, "bg-primary text-primary-foreground")}
          >
            <ShoppingBag className="size-5" aria-hidden />
            {t("nouvelleVente")}
          </Link>
        </div>
      </header>

      {failed ? (
        <p role="alert" className="font-semibold text-destructive">
          {t("erreur")}
        </p>
      ) : data === undefined ? (
        <div
          role="status"
          aria-label={t("chargement")}
          className="h-32 animate-pulse rounded-card bg-muted"
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Figure
              label={t("statVentes")}
              value={formatGNF(data.ventes.total)}
              hint={t("dontCredit", { montant: formatGNF(data.ventes.credit) })}
              icon={ShoppingBag}
              tone="bg-cat-2 text-cat-2-fg"
            />
            <Figure
              label={t("encaisse")}
              value={formatGNF(data.encaisse)}
              hint={t("dontRemboursements", {
                montant: formatGNF(data.remboursements),
              })}
              icon={Banknote}
              tone="bg-cat-4 text-cat-4-fg"
            />
            <Figure
              label={t("benefice")}
              value={formatGNF(data.beneficeEstime)}
              hint={
                data.beneficeSurPct !== undefined && data.beneficeSurPct < 100
                  ? t("beneficeSurPct", { pct: data.beneficeSurPct })
                  : t("beneficeAide")
              }
              icon={TrendingUp}
              tone="bg-cat-6 text-cat-6-fg"
            />
            <Figure
              label={t("statDepenses")}
              value={formatGNF(data.depenses)}
              hint={t("depensesAide")}
              icon={Wallet}
              tone="bg-cat-1 text-cat-1-fg"
            />
          </div>
          <DayLists data={data} stock={stock} />
        </>
      )}
    </div>
  );
}

function Figure({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone: string;
}) {
  return (
    <div className="min-w-0 rounded-card border border-border bg-card p-4 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted-foreground">{label}</p>
        <span
          aria-hidden
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-tile",
            tone,
          )}
        >
          <Icon className="size-5" />
        </span>
      </div>
      <p className="mt-1 whitespace-nowrap text-2xl font-extrabold tabular-nums tracking-[-0.02em]">
        {value}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}
