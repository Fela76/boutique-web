"use client";

import { Bell, History, Menu, PackagePlus, ShoppingBag } from "lucide-react";
import { BoutiqueLogo } from "@/components/layout/BoutiqueLogo";
import { useBoutiqueBrand } from "@/lib/brand/boutique-brand";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatGNF, hourInConakry } from "@/lib/format";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { useDashboard } from "../api/useDashboard";
import { AccueilDesktop } from "./AccueilDesktop";
import { DayFigures } from "./AccueilParts";
import { DayLists } from "./DayLists";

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
export function AccueilScreen({ stock }: { stock?: ReactNode }) {
  const t = useTranslations("accueil");
  const router = useRouter();
  const wideScreen = useMediaQuery("(min-width: 768px)");
  const { data: user } = useCurrentUser();
  const isSeller = user !== undefined && !can(user, "reports.read");
  const brand = useBoutiqueBrand();
  const dashboard = useDashboard(isSeller ? undefined : user?.id);

  useEffect(() => {
    if (isSeller) router.replace("/vente");
  }, [isSeller, router]);

  if (isSeller) return null;
  const data = dashboard.data;
  const fullName = user?.nom ?? "";
  const firstName = fullName.split(/\s+/)[0] ?? "";
  const toCheck = data?.aSurveiller.ventesAVerifier ?? 0;
  const greeting = hourInConakry(new Date()) < 17 ? "salutationMatin" : "salutationSoir";

  if (wideScreen) {
    return (
      <AccueilDesktop
        greeting={t(greeting, { nom: firstName })}
        data={data}
        failed={dashboard.isError}
        stock={stock}
      />
    );
  }

  return (
    <div className="animate-screen">
      <section className="hero-surface hero-flat px-4 pb-14 pt-4 text-white">
        <div className="relative flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/plus"
              aria-label={t("menu")}
              className="press -ml-2 flex size-11 items-center justify-center text-accent"
            >
              <Menu className="size-6" aria-hidden />
            </Link>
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
            {brand !== null ? (
              <div className="mb-3 flex items-center gap-2">
                <BoutiqueLogo logoUrl={brand.logoUrl} className="size-8 rounded-field" />
                <p className="truncate text-sm font-bold text-white">{brand.nom}</p>
              </div>
            ) : null}
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sidebar-foreground">
              {t(greeting, { nom: firstName })}
            </p>
            <h1 className="mt-1 text-[34px] font-extrabold leading-tight tracking-[-0.03em]">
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
              className="h-24 animate-pulse rounded-card bg-white/10"
            />
          ) : (
            <DayFigures
              labels={{
                ventes: t("statVentes"),
                encaisse: t("encaisse"),
                benefice: t("benefice"),
              }}
              ventes={formatGNF(data.ventes.total)}
              encaisse={formatGNF(data.encaisse)}
              benefice={formatGNF(data.beneficeEstime)}
              {...(data.beneficeSurPct !== undefined && data.beneficeSurPct < 100
                ? { beneficeNote: t("beneficeSurPct", { pct: data.beneficeSurPct }) }
                : {})}
            />
          )}

          <div>
            <h2 className="mb-2.5 text-base font-bold">{t("actionsRapides")}</h2>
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
              {can(user, "products.quick-create") ? (
                <Link
                  href="/produits/ajouter"
                  className="press col-span-2 flex min-h-14 items-center gap-3 rounded-card border border-white/20 px-4 text-white"
                >
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-accent"
                  >
                    <PackagePlus className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[17px] font-extrabold">
                      {t("ajouterProduit")}
                    </span>
                    <span className="block text-xs text-sidebar-foreground">
                      {t("ajouterProduitNote")}
                    </span>
                  </span>
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {data !== undefined ? (
        <div className="relative -mt-8 rounded-t-modal bg-background px-4 pb-28 pt-6">
          <span
            aria-hidden
            className="absolute left-1/2 top-2.5 h-1 w-10 -translate-x-1/2 rounded-full bg-border-strong"
          />
          <DayLists data={data} />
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
        "press flex min-h-[120px] flex-col justify-between rounded-card p-4",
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
