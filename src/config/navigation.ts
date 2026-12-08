import {
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  Contact,
  History,
  House,
  Layers,
  LayoutGrid,
  Package,
  RefreshCw,
  ShoppingBag,
  SlidersHorizontal,
  Tag,
  Truck,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { can, type PermissionKey } from "@/lib/auth/permissions";

/** Clé dans `messages/fr.json` > `menu`. */
export type NavLabel =
  | "accueil"
  | "vendre"
  | "ventesDuJour"
  | "mesVentes"
  | "stock"
  | "produits"
  | "clients"
  | "achats"
  | "depenses"
  | "rapports"
  | "synchro"
  | "reglages"
  | "plus"
  | "historique"
  | "aVerifier"
  | "fournisseurs"
  | "aCommander"
  | "inventaires"
  | "mouvements"
  | "categories"
  | "synchronisation"
  | "utilisateurs";

type Role = "ADMIN" | "VENDEUR";

export interface NavItem {
  href: string;
  label: NavLabel;
  icon: LucideIcon;
  /** Masqué si l'utilisateur n'a pas cette permission. */
  permission: PermissionKey;
  /** Réservé à ces rôles, même si la permission existe (design : menu du vendeur). */
  roles?: readonly Role[];
  /** Masqué si l'utilisateur a aussi cette permission (« Mes ventes » / « Ventes du jour »). */
  hideWith?: PermissionKey;
}

export interface NavUser {
  role: Role;
  permissions: readonly PermissionKey[];
}

/**
 * Menu de la tablette et de l'ordinateur (rail et menu latéral), dans l'ordre
 * du design v19. L'interface cache ce que le rôle ne permet pas ; l'API décide.
 */
export const MAIN_NAV: readonly NavItem[] = [
  { href: "/accueil", label: "accueil", icon: House, permission: "reports.read" },
  { href: "/vente", label: "vendre", icon: ShoppingBag, permission: "sales.create" },
  { href: "/ventes", label: "ventesDuJour", icon: History, permission: "sales.read-all" },
  {
    href: "/ventes",
    label: "mesVentes",
    icon: History,
    permission: "sales.read-own",
    hideWith: "sales.read-all",
  },
  { href: "/stock", label: "stock", icon: Layers, permission: "stock.read" },
  { href: "/produits", label: "produits", icon: Package, permission: "products.read" },
  { href: "/clients", label: "clients", icon: Users, permission: "customers.read" },
  { href: "/achats", label: "achats", icon: Truck, permission: "purchases.manage" },
  { href: "/depenses", label: "depenses", icon: Wallet, permission: "expenses.manage" },
  { href: "/rapports", label: "rapports", icon: ChartColumn, permission: "reports.read" },
  {
    href: "/synchronisation",
    label: "synchro",
    icon: RefreshCw,
    permission: "sync.push",
    roles: ["ADMIN"],
  },
  {
    href: "/reglages",
    label: "reglages",
    icon: SlidersHorizontal,
    permission: "boutique.read",
  },
];

/** Onglet « Plus » de la barre du téléphone (administrateur). */
const MORE_TAB: NavItem = {
  href: "/plus",
  label: "plus",
  icon: LayoutGrid,
  permission: "reports.read",
  roles: ["ADMIN"],
};

/** Modules de l'écran « Plus » (téléphone, administrateur), dans l'ordre du design. */
export const MORE_TILES: readonly NavItem[] = [
  { href: "/produits", label: "produits", icon: Package, permission: "products.read" },
  { href: "/clients", label: "clients", icon: Users, permission: "customers.read" },
  {
    href: "/ventes/historique",
    label: "historique",
    icon: History,
    permission: "sales.read-all",
  },
  { href: "/achats", label: "achats", icon: Truck, permission: "purchases.manage" },
  {
    href: "/fournisseurs",
    label: "fournisseurs",
    icon: Contact,
    permission: "suppliers.manage",
  },
  { href: "/stock", label: "stock", icon: Layers, permission: "stock.read" },
  {
    href: "/stock/a-commander",
    label: "aCommander",
    icon: ShoppingBag,
    permission: "stock.read",
  },
  {
    href: "/stock/inventaires",
    label: "inventaires",
    icon: ClipboardCheck,
    permission: "inventories.manage",
  },
  {
    href: "/stock/mouvements",
    label: "mouvements",
    icon: ClipboardList,
    permission: "stock.read",
  },
  { href: "/depenses", label: "depenses", icon: Wallet, permission: "expenses.manage" },
  { href: "/rapports", label: "rapports", icon: ChartColumn, permission: "reports.read" },
  { href: "/ventes", label: "ventesDuJour", icon: History, permission: "sales.read-all" },
  {
    href: "/produits/categories",
    label: "categories",
    icon: Tag,
    permission: "categories.write",
  },
  {
    href: "/synchronisation",
    label: "synchronisation",
    icon: RefreshCw,
    permission: "sync.push",
  },
  {
    href: "/reglages/utilisateurs",
    label: "utilisateurs",
    icon: UserCog,
    permission: "users.manage",
  },
  {
    href: "/reglages",
    label: "reglages",
    icon: SlidersHorizontal,
    permission: "boutique.read",
  },
];

/** Les modules de « Plus » rangés en listes, dans l'ordre d'affichage. */
export const MORE_GROUPS: readonly {
  title: "ventes" | "stock" | "achats" | "gestion";
  labels: readonly NavLabel[];
}[] = [
  { title: "ventes", labels: ["ventesDuJour", "historique", "clients"] },
  {
    title: "stock",
    labels: [
      "produits",
      "categories",
      "stock",
      "aCommander",
      "inventaires",
      "mouvements",
    ],
  },
  { title: "achats", labels: ["achats", "fournisseurs", "depenses"] },
  {
    title: "gestion",
    labels: ["rapports", "utilisateurs", "synchronisation", "reglages"],
  },
];

/** Écrans qui existent déjà ; tout autre lien du menu mène à « Bientôt disponible ». */
const IMPLEMENTED_HREFS: readonly string[] = [
  "/accueil",
  "/vente",
  "/ventes",
  "/ventes/historique",
  "/rapports",
  "/depenses",
  "/depenses/categories",
  "/synchronisation",
  "/ventes/a-verifier",
  "/produits",
  "/clients",
  "/plus",
  "/produits/categories",
  "/stock",
  "/stock/a-commander",
  "/stock/inventaires",
  "/fournisseurs",
  "/achats",
  "/stock/mouvements",
  "/reglages",
  "/reglages/utilisateurs",
];

export const PENDING_HREFS: readonly string[] = [
  ...new Set([...MAIN_NAV, ...MORE_TILES].map((item) => item.href)),
].filter((href) => !IMPLEMENTED_HREFS.includes(href));

function isVisible(user: NavUser, item: NavItem): boolean {
  if (item.roles !== undefined && !item.roles.includes(user.role)) return false;
  if (item.hideWith !== undefined && can(user, item.hideWith)) return false;
  return can(user, item.permission);
}

export function visibleItems(user: NavUser, items: readonly NavItem[]): NavItem[] {
  return items.filter((item) => isVisible(user, item));
}

function find(label: NavLabel): NavItem {
  const item = MAIN_NAV.find((candidate) => candidate.label === label);
  if (item === undefined) {
    throw new Error(`Entrée de menu inconnue : ${label}`);
  }
  return item;
}

/**
 * Barre du bas du téléphone. Le bouton de scan occupe le centre : les deux
 * premiers onglets sont à gauche, les autres à droite.
 */
export function phoneTabs(user: NavUser): { left: NavItem[]; right: NavItem[] } {
  const tabs =
    user.role === "ADMIN"
      ? [find("accueil"), find("vendre"), find("ventesDuJour"), MORE_TAB]
      : [find("vendre"), find("mesVentes"), find("produits")];
  const visible = visibleItems(user, tabs);
  return { left: visible.slice(0, 2), right: visible.slice(2) };
}

/** Un lien est actif sur sa page et sous elle (`/ventes` n'active pas `/vente`). */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Écrans où le bouton Scanner flottant n'apparaît pas : Encaisser, Reçu,
 * formulaires et changement de mot de passe (la Connexion est hors du cadre).
 */
const NO_SCAN_PATTERNS: readonly RegExp[] = [
  /\/encaisser$/,
  /\/recu$/,
  /\/nouveau$/,
  /\/modifier$/,
  /\/importer$/,
  /\/receptionner$/,
  /\/sortie$/,
  /^\/changer-mot-de-passe$/,
];

/** Formulaires et écrans de saisie : plein écran sur téléphone, sans barre du bas. */
const FORM_PATTERNS: readonly RegExp[] = [
  /\/nouveau$/,
  /\/modifier$/,
  /\/sortie$/,
  /\/receptionner$/,
  /^\/produits\/importer$/,
];

export function isFormPath(pathname: string): boolean {
  return FORM_PATTERNS.some((pattern) => pattern.test(pathname));
}

export function showsFloatingScan(pathname: string): boolean {
  return !NO_SCAN_PATTERNS.some((pattern) => pattern.test(pathname));
}
