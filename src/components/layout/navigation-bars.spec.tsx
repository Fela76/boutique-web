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

let pathname = "/accueil";
const onScan = vi.fn();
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

  it("vendeur : Vendre, Mes ventes, scan, Produits", () => {
    renderWithProviders(<BottomBar user={vendeur} onScan={onScan} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav)).toEqual(["Vendre", "Mes ventes", "Produits"]);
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
  it("vendeur : Vendre, Mes ventes, Produits, Réglages", () => {
    renderWithProviders(<SideRail user={vendeur} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav)).toEqual(["Vendre", "Mes ventes", "Produits", "Réglages"]);
  });

  it("propose le bouton clair / sombre et la déconnexion", () => {
    renderWithProviders(<SideRail user={admin} />);
    expect(
      screen.getByRole("button", { name: /mode sombre|mode clair/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Se déconnecter" })).toBeInTheDocument();
  });
});

describe("Sidebar (ordinateur)", () => {
  it("administrateur : les 11 entrées, le nom et le rôle", () => {
    renderWithProviders(<Sidebar user={admin} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav)).toHaveLength(11);
    expect(screen.getByText("Fatou")).toBeInTheDocument();
    expect(screen.getByText("Administrateur")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /mode sombre|mode clair/ }),
    ).toBeInTheDocument();
  });

  it("vendeur : 4 entrées seulement", () => {
    renderWithProviders(<Sidebar user={vendeur} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav)).toEqual(["Vendre", "Mes ventes", "Produits", "Réglages"]);
    expect(screen.getByText("Vendeur")).toBeInTheDocument();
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
