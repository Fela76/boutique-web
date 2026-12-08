"use client";

import {
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Layers,
  PackageMinus,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { can, type PermissionKey } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatGNF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useStockSummary } from "../api/queries";

const SHORTCUTS: readonly {
  href: string;
  label: "aCommander" | "inventaire" | "mouvements" | "sortie";
  icon: LucideIcon;
  permission: PermissionKey;
}[] = [
  {
    href: "/stock/a-commander",
    label: "aCommander",
    icon: ShoppingBag,
    permission: "stock.read",
  },
  {
    href: "/stock/inventaires",
    label: "inventaire",
    icon: ClipboardCheck,
    permission: "inventories.manage",
  },
  {
    href: "/stock/mouvements",
    label: "mouvements",
    icon: ClipboardList,
    permission: "stock.read",
  },
  {
    href: "/stock/sortie",
    label: "sortie",
    icon: PackageMinus,
    permission: "stock.adjust",
  },
];

/**
 * Le stock mis en avant (« Plus » et tableau de bord) : sa valeur, ce qui manque (épuisés, stock
 * faible) et les gestes courants, sans avoir à chercher dans les listes. Hors
 * ligne, les chiffres s'effacent mais les raccourcis restent.
 */
export function StockSpotlight() {
  const { data: user } = useCurrentUser();
  if (user === undefined || !can(user, "stock.read")) return null;
  return <Spotlight user={user} />;
}

function Spotlight({ user }: { user: SessionUser }) {
  const t = useTranslations("stock");
  const figures = useStockSummary().data;

  return (
    <section
      aria-labelledby="stock-en-avant"
      className="hero-surface flex flex-col gap-3 rounded-card p-4 shadow-card"
    >
      <Link href="/stock" className="press relative flex min-h-12 items-center gap-3">
        <span
          aria-hidden
          className="flex size-12 shrink-0 items-center justify-center rounded-field bg-accent text-accent-foreground"
        >
          <Layers className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span
            id="stock-en-avant"
            className="block text-xl font-extrabold leading-tight text-white"
          >
            {t("miseEnAvant.titre")}
          </span>
          <span className="block text-sm leading-snug tabular-nums">
            {figures === undefined
              ? t("miseEnAvant.aide")
              : t("miseEnAvant.valeur", { montant: formatGNF(figures.valeurTotale) })}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0" aria-hidden />
      </Link>

      {figures !== undefined ? (
        <div className="relative grid grid-cols-2 gap-2">
          <Alert
            label={t("miseEnAvant.epuises")}
            count={figures.etats.epuise + figures.etats.negatif}
            tone="bg-destructive-muted text-destructive"
          />
          <Alert
            label={t("miseEnAvant.faibles")}
            count={figures.etats.faible}
            tone="bg-warning-muted text-warning"
          />
        </div>
      ) : null}

      <ul className="relative grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-2">
        {SHORTCUTS.filter((shortcut) => can(user, shortcut.permission)).map(
          (shortcut) => (
            <li key={shortcut.href}>
              <Link
                href={shortcut.href}
                className="press flex h-full min-h-12 items-center gap-1.5 rounded-field border border-white/20 px-2.5 py-2 text-sm font-bold leading-tight text-white"
              >
                <shortcut.icon className="size-[18px] shrink-0 text-accent" aria-hidden />
                {t(`ecran.tuiles.${shortcut.label}`)}
              </Link>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

/** Un nombre à surveiller ; il ne prend sa couleur que s'il y a quelque chose à faire. */
function Alert({ label, count, tone }: { label: string; count: number; tone: string }) {
  return (
    <Link
      href="/stock/a-commander"
      className={cn(
        "press flex flex-col rounded-field px-3 py-2",
        count > 0 ? tone : "bg-white/10 text-white",
      )}
    >
      <span className="text-2xl font-extrabold leading-tight tabular-nums">{count}</span>
      <span className="text-sm font-semibold leading-tight">{label}</span>
    </Link>
  );
}
