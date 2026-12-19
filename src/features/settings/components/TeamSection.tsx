"use client";

import { ChevronRight, Tag, Users, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { DevicesList } from "./DevicesList";
import { SectionFrame } from "./SectionFrame";

interface TeamLink {
  href: string;
  icon: LucideIcon;
  label: string;
  hint?: string;
}

/** Équipe et appareils (admin) : utilisateurs, appareils autorisés, catégories de produits et de dépenses. */
export function TeamSection() {
  const t = useTranslations("reglages");
  const { data: user } = useCurrentUser();
  const links: TeamLink[] = [
    ...(can(user, "users.manage")
      ? [
          {
            href: "/reglages/utilisateurs",
            icon: Users,
            label: t("equipe.utilisateurs"),
            hint: t("equipe.utilisateursAide"),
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
    <SectionFrame section="equipe" title={t("sections.equipe")}>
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
      {can(user, "devices.manage") ? (
        <DevicesList currentDeviceId={user?.deviceId ?? null} />
      ) : null}
    </SectionFrame>
  );
}
