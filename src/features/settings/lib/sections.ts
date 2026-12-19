import {
  Info,
  Palette,
  Receipt,
  Store,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";

export type SectionId =
  "profil" | "boutique" | "recu" | "paiements" | "equipe" | "apparence" | "apropos";

export interface SettingsSection {
  id: SectionId;
  href: string;
  icon: LucideIcon;
  /** Qui la voit : l'API recontrôle les droits à chaque enregistrement. */
  visible: (user: SessionUser | undefined) => boolean;
}

const always = (user: SessionUser | undefined): boolean => user !== undefined;
const shopAdmin = (user: SessionUser | undefined): boolean => can(user, "boutique.write");

/** L'admin voit tout ; le vendeur : Mon profil, Apparence, À propos. */
export const SECTIONS: readonly SettingsSection[] = [
  { id: "profil", href: "/reglages/profil", icon: UserRound, visible: always },
  { id: "boutique", href: "/reglages/boutique", icon: Store, visible: shopAdmin },
  { id: "recu", href: "/reglages/recu", icon: Receipt, visible: shopAdmin },
  { id: "paiements", href: "/reglages/paiements", icon: Wallet, visible: shopAdmin },
  {
    id: "equipe",
    href: "/reglages/equipe",
    icon: Users,
    visible: (user) => can(user, "users.manage") || can(user, "devices.manage"),
  },
  { id: "apparence", href: "/reglages/apparence", icon: Palette, visible: always },
  { id: "apropos", href: "/reglages/apropos", icon: Info, visible: always },
];

export function visibleSections(user: SessionUser | undefined): SettingsSection[] {
  return SECTIONS.filter((section) => section.visible(user));
}

/** La section ouverte d'après l'adresse (les écrans Utilisateurs font partie de « Équipe »). */
export function sectionOfPath(pathname: string): SectionId | null {
  if (pathname.startsWith("/reglages/utilisateurs")) return "equipe";
  return SECTIONS.find((section) => pathname.startsWith(section.href))?.id ?? null;
}
