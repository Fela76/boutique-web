import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { boutiqueFixture } from "../lib/fixtures";
import { SettingsList } from "./SettingsList";

let currentUser: SessionUser;
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: currentUser }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/reglages/recu" }));

const admin: SessionUser = {
  id: "u1",
  nom: "Fatou Bah",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};
const vendeur: SessionUser = {
  ...admin,
  role: "VENDEUR",
  permissions: ["boutique.read", "sales.create"],
};

describe("SettingsList", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  });

  it("l'admin voit les sept sections avec le résumé de chaque valeur", async () => {
    currentUser = admin;
    stubApi({ "GET /api/boutique": boutiqueFixture });
    renderWithProviders(<SettingsList />);

    for (const name of [
      "Mon profil",
      "Ma boutique",
      "Reçu",
      "Ventes et paiements",
      "Équipe et appareils",
      "Apparence",
      "À propos",
    ]) {
      expect(
        await screen.findByRole("link", { name: new RegExp(name) }),
      ).toBeInTheDocument();
    }
    expect(await screen.findByText("Alimentation Bah & Frères")).toBeInTheDocument();
    expect(screen.getByText("Ticket 80 mm")).toBeInTheDocument();
    expect(screen.getByText("3 moyens actifs")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Reçu/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("le vendeur ne voit que Mon profil, Apparence et À propos", async () => {
    currentUser = vendeur;
    stubApi({ "GET /api/boutique": { ...boutiqueFixture, email: null } });
    renderWithProviders(<SettingsList />);

    expect(await screen.findByRole("link", { name: /Mon profil/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Apparence/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /À propos/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Ma boutique/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Reçu/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Ventes et paiements/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Équipe/ })).not.toBeInTheDocument();
  });
});
