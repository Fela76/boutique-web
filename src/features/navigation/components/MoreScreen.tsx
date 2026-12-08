"use client";

import { ChevronRight, SlidersHorizontal } from "lucide-react";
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

/**
 * Écran « Plus » du téléphone : le stock en avant, « Mes réglages » dessous, puis
 * les modules en listes groupées (icône, nom, courte explication, chevron).
 * `stock` est la carte fournie par la page : ses écrans ne sont pas répétés.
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
      .filter((label) => label !== "reglages")
      .flatMap((label) => visible.filter((i) => i.label === label)),
  })).filter((group) => group.items.length > 0);

  return (
    <>
      <ScreenHeader title={t("menu.plus")} action={<ConnectionIndicator />} />
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
        {stock}
        {visible.some((item) => item.label === "reglages") ? <SettingsLink /> : null}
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

/** Accès aux réglages, bien visible : son compte, la boutique et le thème. */
function SettingsLink() {
  const t = useTranslations("plus");
  return (
    <Link
      href="/reglages"
      className="press flex min-h-16 items-center gap-3.5 rounded-card border border-border bg-card px-4 py-3 shadow-card"
    >
      <span
        aria-hidden
        className="flex size-12 shrink-0 items-center justify-center rounded-field bg-muted text-primary"
      >
        <SlidersHorizontal className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold leading-tight">
          {t("mesReglages")}
        </span>
        <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
          {t("mesReglagesAide")}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
