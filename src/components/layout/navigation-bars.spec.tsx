import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { showsFloatingScan, type NavUser } from "@/config/navigation";
import { PERMISSION_KEYS, type PermissionKey } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { renderWithProviders } from "@/test/render";
import { BottomBar } from "./BottomBar";
import { Sidebar } from "./Sidebar";
import { SideRail } from "./SideRail";
import { TopBar } from "./TopBar";

let pathname = "/accueil";
const onScan = vi.fn();
let stockAlerts = 0;
vi.mock("./use-stock-alerts", () => ({ useStockAlerts: () => stockAlerts }));
const noop = () => undefined;
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ replace: vi.fn() }),
}));
// L'indicateur lit la base locale (Dexie) : hors sujet pour ces tests.
vi.mock("@/features/sales/api/useBoutiqueInfo", () => ({
  useBoutiqueInfo: () => ({ nom: "Alimentation Bah", adresse: null, telephone: null }),
}));
vi.mock("@/components/shared/ConnectionIndicator", () => ({
  ConnectionIndicator: () => <span>En ligne</span>,
}));

const VENDEUR_PERMISSIONS: readonly PermissionKey[] = [
  "boutique.read",
  "products.read",
  "sales.create",
  "sales.read-own",
  "reports.read-own",
  "sync.push",
];

const admin: SessionUser = {
  id: "u1",
  nom: "Fatou",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};
const vendeur: SessionUser = {
  ...admin,
  id: "u2",
  nom: "Mamadou",
  role: "VENDEUR",
  permissions: [...VENDEUR_PERMISSIONS],
};

function linkNames(nav: HTMLElement): string[] {
  return within(nav)
    .getAllByRole("link")
    .map((link) => link.getAttribute("aria-label") ?? link.textContent ?? "");
}

beforeEach(() => {
  pathname = "/accueil";
  stockAlerts = 0;
});

describe("BottomBar (téléphone)", () => {
  it("administrateur : Accueil, Vendre, scan au centre, Ventes du jour, Plus", async () => {
    const user = userEvent.setup();
    renderWithProviders(<BottomBar user={admin satisfies NavUser} onScan={onScan} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav)).toEqual(["Accueil", "Vendre", "Ventes du jour", "Plus"]);
    // Le bouton central ouvre le scan : ce n'est plus un lien vers Vendre.
    await user.click(within(nav).getByRole("button", { name: "Scanner un produit" }));
    expect(onScan).toHaveBeenCalledOnce();
  });

  it("vendeur : Vendre, Mes ventes, scan, Produits, Paramètres (pas de trou à droite)", () => {
    renderWithProviders(<BottomBar user={vendeur} onScan={onScan} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav)).toEqual(["Vendre", "Mes ventes", "Produits", "Paramètres"]);
    expect(
      within(nav).getByRole("button", { name: "Scanner un produit" }),
    ).toBeInTheDocument();
  });

  it("marque l'onglet de la page courante", () => {
    pathname = "/vente";
    renderWithProviders(<BottomBar user={admin} onScan={onScan} />);
    expect(screen.getByRole("link", { name: "Vendre" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Accueil" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("allume « Plus » sur un module qu'il contient", () => {
    pathname = "/clients";
    renderWithProviders(<BottomBar user={admin} onScan={onScan} />);
    expect(screen.getByRole("link", { name: "Plus" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

describe("SideRail (tablette)", () => {
  it("vendeur : Vendre, Mes ventes, Produits, Paramètres", () => {
    renderWithProviders(<SideRail user={vendeur} onExpand={noop} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav)).toEqual(["Vendre", "Mes ventes", "Produits", "Paramètres"]);
  });

  it("le pied du rail agrandit le menu", async () => {
    const user = userEvent.setup();
    const onExpand = vi.fn();
    renderWithProviders(<SideRail user={admin} onExpand={onExpand} />);
    await user.click(screen.getByRole("button", { name: "Agrandir le menu" }));
    expect(onExpand).toHaveBeenCalledOnce();
  });
});

describe("Sidebar (ordinateur)", () => {
  it("administrateur : Accueil et Vendre en tête, puis les familles", () => {
    renderWithProviders(<Sidebar user={admin} onCollapse={noop} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav).slice(0, 5)).toEqual([
      "Accueil",
      "Vendre",
      "Stock",
      "Produits",
      "Catégories",
    ]);
    expect(linkNames(nav)).toContain("Fournisseurs");
    expect(within(nav).getAllByRole("button")).toHaveLength(4);
  });

  it("une famille se replie et se rouvre", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Sidebar user={admin} onCollapse={noop} />);
    const group = screen.getByRole("button", { name: "Achats et dépenses" });
    expect(group).toHaveAttribute("aria-expanded", "true");
    await user.click(group);
    expect(screen.queryByRole("link", { name: "Fournisseurs" })).not.toBeInTheDocument();
    await user.click(group);
    expect(screen.getByRole("link", { name: "Fournisseurs" })).toBeInTheDocument();
  });

  it("n'allume que l'entrée la plus précise", () => {
    pathname = "/ventes/historique";
    renderWithProviders(<Sidebar user={admin} onCollapse={noop} />);
    expect(screen.getByRole("link", { name: "Historique" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Ventes du jour" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("vendeur : 4 entrées seulement", () => {
    renderWithProviders(<Sidebar user={vendeur} onCollapse={noop} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav)).toEqual(["Vendre", "Mes ventes", "Produits", "Paramètres"]);
  });
});

describe("alertes de stock dans le menu", () => {
  it("le nombre de produits à commander suit « Stock », même famille repliée", async () => {
    stockAlerts = 3;
    const user = userEvent.setup();
    renderWithProviders(<Sidebar user={admin} onCollapse={noop} />);
    expect(
      screen.getByRole("link", { name: /Stock.*3 produits à commander/ }),
    ).toHaveAttribute("href", "/stock");
    const group = screen.getByRole("button", { name: "Stock et produits" });
    await user.click(group);
    expect(group).toHaveAccessibleName(/3 produits à commander/);
  });

  it("le rail de la tablette l'annonce aussi", () => {
    stockAlerts = 1;
    renderWithProviders(<SideRail user={admin} onExpand={noop} />);
    expect(
      screen.getByRole("link", { name: "Stock, 1 produit à commander" }),
    ).toBeInTheDocument();
  });
});

describe("TopBar (tablette et ordinateur)", () => {
  it("dit où l'on est", () => {
    pathname = "/stock/inventaires";
    renderWithProviders(<TopBar user={vendeur} />);
    const trail = screen.getByRole("navigation", { name: "Fil d'Ariane" });
    expect(within(trail).getByRole("link", { name: "Stock" })).toHaveAttribute(
      "href",
      "/stock",
    );
    expect(within(trail).getByText("Inventaires")).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("thème, et menu du compte avec le nom, le rôle et la déconnexion", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TopBar user={vendeur} />);
    expect(
      screen.getByRole("button", { name: /mode sombre|mode clair/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mon compte" }));
    expect(screen.getByText("Vendeur")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mes paramètres" })).toHaveAttribute(
      "href",
      "/reglages",
    );
    expect(screen.getByRole("button", { name: "Se déconnecter" })).toBeInTheDocument();
  });
});

describe("showsFloatingScan", () => {
  it("se cache sur Encaisser, Reçu et les formulaires, pas ailleurs", () => {
    for (const path of [
      "/vente/encaisser",
      "/ventes/42/recu",
      "/produits/nouveau",
      "/clients/3/modifier",
      "/produits/importer",
      "/achats/7/receptionner",
      "/stock/sortie",
      "/changer-mot-de-passe",
    ]) {
      expect(showsFloatingScan(path), path).toBe(false);
    }
    for (const path of ["/accueil", "/vente", "/stock", "/produits/12", "/reglages"]) {
      expect(showsFloatingScan(path), path).toBe(true);
    }
  });
});
