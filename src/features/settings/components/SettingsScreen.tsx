"use client";

import {
  ChevronRight,
  KeyRound,
  Tag,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useBoutique } from "../api/queries";
import { DevicesList } from "./DevicesList";
import { DiscountCeiling } from "./DiscountCeiling";
import { ProfileHeader } from "./ProfileHeader";
import { ShopCard } from "./ShopCard";
import { ThemeSwitchRow } from "./ThemeSwitchRow";

interface SettingLink {
  href: string;
  icon: LucideIcon;
  label: string;
  hint?: string;
}

/**
 * Réglages du design : profil connecté, fiche boutique, plafond de remise, raccourcis (utilisateurs, catégories),
 * mode sombre, appareils, déconnexion. Les blocs réservés à l'admin n'apparaissent que s'il en a le droit.
 */
export function SettingsScreen() {
  const t = useTranslations("reglages");
  const { data: user } = useCurrentUser();
  const canReadShop = can(user, "boutique.read");
  const boutique = useBoutique(canReadShop);

  const links: SettingLink[] = [
    { href: "/changer-mot-de-passe", icon: KeyRound, label: t("changerMotDePasse") },
    ...(can(user, "users.manage")
      ? [
          {
            href: "/reglages/utilisateurs",
            icon: Users,
            label: t("utilisateurs"),
            hint: t("utilisateursAide"),
          },
        ]
      : []),
    ...(can(user, "categories.read")
      ? [
          { href: "/produits/categories", icon: Tag, label: t("categoriesProduits") },
          { href: "/depenses/categories", icon: Wallet, label: t("categoriesDepenses") },
        ]
      : []),
  ];

  return (
    <>
      <ScreenHeader title={t("titre")} backHref="/plus" />
      <div className="flex flex-col gap-3.5">
        {user !== undefined ? <ProfileHeader user={user} /> : null}
        {boutique.data !== undefined ? <ShopCard boutique={boutique.data} /> : null}
        {boutique.data !== undefined ? (
          <DiscountCeiling
            value={boutique.data.plafondRemisePct}
            canEdit={can(user, "boutique.write")}
          />
        ) : null}
        <ul className="divide-y divide-border rounded-card border border-border bg-card px-3.5 shadow-card">
          {links.map(({ href, icon: Icon, label, hint }) => (
            <li key={href}>
              <Link href={href} className="press flex min-h-16 items-center gap-3 py-3">
                <span
                  aria-hidden
                  className="flex size-7 shrink-0 items-center justify-center text-primary"
                >
                  <Icon className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{label}</span>
                  {hint !== undefined ? (
                    <span className="block text-sm text-muted-foreground">{hint}</span>
                  ) : null}
                </span>
                <ChevronRight className="size-5 shrink-0 text-subtle" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <ThemeSwitchRow />
        {can(user, "devices.manage") ? (
          <DevicesList currentDeviceId={user?.deviceId ?? null} />
        ) : null}
        <LogoutButton tinted />
      </div>
    </>
  );
}
