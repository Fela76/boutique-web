import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NavUser } from "@/config/navigation";
import { PERMISSION_KEYS, type PermissionKey } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { renderWithProviders } from "@/test/render";
import { BottomBar } from "./BottomBar";
import { Sidebar } from "./Sidebar";
import { SideRail } from "./SideRail";

let pathname = "/accueil";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ replace: vi.fn() }),
}));
// L'indicateur lit la base locale (Dexie) : hors sujet pour ces tests.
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
    .map((link) => link.textContent ?? "");
}

beforeEach(() => {
  pathname = "/accueil";
});

describe("BottomBar (téléphone)", () => {
  it("administrateur : deux onglets, le scan au centre, puis Ventes du jour et Plus", () => {
    renderWithProviders(<BottomBar user={admin satisfies NavUser} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav)).toEqual([
      "Accueil",
      "Vendre",
      "Scanner un produit",
      "Ventes du jour",
      "Plus",
    ]);
    expect(within(nav).getByRole("link", { name: "Scanner un produit" })).toHaveAttribute(
      "href",
      "/vente",
    );
  });

  it("vendeur : Vendre, Mes ventes, scan, Produits", () => {
    renderWithProviders(<BottomBar user={vendeur} />);
    const nav = screen.getByRole("navigation", { name: "Menu principal" });
    expect(linkNames(nav)).toEqual([
      "Vendre",
      "Mes ventes",
      "Scanner un produit",
      "Produits",
    ]);
  });

  it("marque l'onglet de la page courante", () => {
    pathname = "/vente";
    renderWithProviders(<BottomBar user={admin} />);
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
    renderWithProviders(<BottomBar user={admin} />);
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
