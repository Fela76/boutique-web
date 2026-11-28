import {
  House,
  Package,
  ShoppingCart,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { PermissionKey } from "@/lib/auth/permissions";

export interface NavItem {
  href: string;
  /** Clé dans `messages/fr.json` > `menu`. */
  label: "accueil" | "vendre" | "produits" | "clients" | "utilisateurs";
  icon: LucideIcon;
  /** Masqué si l'utilisateur n'a pas cette permission. */
  permission: PermissionKey;
}

/** Menu principal. L'interface cache ce que le rôle ne permet pas ; l'API décide. */
export const NAVIGATION: readonly NavItem[] = [
  { href: "/accueil", label: "accueil", icon: House, permission: "reports.read-own" },
  { href: "/vente", label: "vendre", icon: ShoppingCart, permission: "sales.create" },
  { href: "/produits", label: "produits", icon: Package, permission: "products.read" },
  { href: "/clients", label: "clients", icon: Users, permission: "customers.read" },
  {
    href: "/reglages/utilisateurs",
    label: "utilisateurs",
    icon: UserCog,
    permission: "users.manage",
  },
];
