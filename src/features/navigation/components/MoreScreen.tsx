"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import {
  MORE_GROUPS,
  MORE_TILES,
  visibleItems,
  type NavItem,
  type NavLabel,
} from "@/config/navigation";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";

const IN_STOCK_CARD: readonly NavLabel[] = [
  "stock",
  "aCommander",
  "inventaires",
  "mouvements",
];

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
 * Écran « Plus » du téléphone : le profil au centre, puis les modules en listes
 * groupées (icône, nom, courte explication, chevron). `stock` est la carte mise
 * en avant, fournie par la page : ses écrans ne sont alors pas répétés en liste.
 */
export function MoreScreen({ stock }: { stock?: ReactNode }) {
  const t = useTranslations();
  const { data: user } = useCurrentUser();
  const visible = user === undefined ? [] : visibleItems(user, MORE_TILES);
  const featured = stock !== undefined && user !== undefined && can(user, "stock.read");
  const groups = MORE_GROUPS.map((group) => ({
    title: group.title,
    heading: featured && group.title === "stock" ? "catalogue" : group.title,
    items: group.labels
      .filter((label) => !(featured && IN_STOCK_CARD.includes(label)))
      .flatMap((label) => visible.filter((i) => i.label === label)),
  })).filter((group) => group.items.length > 0);

  return (
    <>
      <ScreenHeader title={t("menu.plus")} action={<ConnectionIndicator />} />
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
        {user !== undefined ? (
          <div className="flex flex-col items-center gap-1 text-center">
            <span
              aria-hidden
              className="flex size-20 items-center justify-center rounded-full bg-primary text-2xl font-bold text-primary-foreground"
            >
              {initials(user.nom)}
            </span>
            <p className="mt-2 max-w-full break-words text-xl font-bold">{user.nom}</p>
            <p className="text-sm text-muted-foreground">
              {t(`utilisateurs.roles.${user.role}`)}
            </p>
            <Link
              href="/reglages"
              className="press mt-2 flex min-h-11 items-center rounded-full border border-border-strong bg-card px-5 text-sm font-bold"
            >
              {t("plus.mesReglages")}
            </Link>
          </div>
        ) : null}
        {stock}
        {groups.map((group) => (
          <section
            key={group.title}
            aria-labelledby={`plus-${group.title}`}
            className="flex flex-col gap-2"
          >
            <h2 id={`plus-${group.title}`} className="text-base font-bold">
              {t(`plus.groupes.${group.heading}`)}
            </h2>
            <ul className="divide-y divide-border rounded-card border border-border bg-card px-4 shadow-card">
              {group.items.map((item) => (
                <Row key={item.href} item={item} />
              ))}
            </ul>
          </section>
        ))}
        <LogoutButton />
      </div>
    </>
  );
}

function Row({ item }: { item: NavItem }) {
  const t = useTranslations();
  return (
    <li>
      <Link href={item.href} className="press flex min-h-16 items-center gap-3.5 py-3">
        <item.icon className="size-6 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-tight">
            {t(`menu.${item.label}`)}
          </span>
          <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
            {t(`plus.aide.${item.label}`)}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}
