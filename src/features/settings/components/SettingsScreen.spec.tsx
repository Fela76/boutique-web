import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { THEME_STORAGE_KEY } from "@/lib/theme/theme";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { SettingsScreen } from "./SettingsScreen";

let currentUser: SessionUser;
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: currentUser }),
}));
vi.mock("@/components/layout/use-logout", () => ({ useLogout: () => vi.fn() }));

const admin: SessionUser = {
  id: "u1",
  nom: "Fatou",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: "d1",
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};
const vendeur: SessionUser = {
  ...admin,
  role: "VENDEUR",
  permissions: ["products.read"],
};

const boutique = {
  id: "b1",
  nom: "Alimentation Bah & Frères",
  adresse: "Madina, Conakry",
  telephone: "+224622451890",
  logoUrl: null,
  plafondRemisePct: 5,
};
const devices = [
  { id: "d1", code: "A1", nom: "Tablette du comptoir", actif: true, dernierSyncAt: null },
  {
    id: "d2",
    code: "A2",
    nom: "Téléphone d'Aminata",
    actif: true,
    dernierSyncAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
  },
];

function stubSystemTheme(dark: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: dark,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

describe("SettingsScreen", () => {
  beforeEach(() => {
    currentUser = admin;
    localStorage.clear();
    document.documentElement.classList.remove("dark");
  });
  afterEach(() => vi.unstubAllGlobals());

  it("l'admin voit la boutique, le plafond de remise, les raccourcis et les appareils", async () => {
    stubSystemTheme(false);
    stubApi({ "GET /api/boutique": boutique, "GET /api/devices": devices });
    renderWithProviders(<SettingsScreen />);

    expect(await screen.findByText("Alimentation Bah & Frères")).toBeInTheDocument();
    expect(screen.getByText("Fatou")).toBeInTheDocument();
    expect(screen.getByText("Administrateur")).toBeInTheDocument();
    expect(screen.getByText("5 %")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Utilisateurs/ })).toHaveAttribute(
      "href",
      "/reglages/utilisateurs",
    );
    expect(
      screen.getByRole("link", { name: /Catégories de produits/ }),
    ).toBeInTheDocument();
    expect(await screen.findByText("A1 · Tablette du comptoir")).toBeInTheDocument();
    expect(screen.getByText("Cet appareil")).toBeInTheDocument();
    expect(screen.getByText("Vu il y a 2 h")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Se déconnecter" })).toBeInTheDocument();
  });

  it("le plafond se règle par pas de 5 % et s'enregistre", async () => {
    stubSystemTheme(false);
    const { calls } = stubApi({
      "GET /api/boutique": boutique,
      "GET /api/devices": devices,
      "PATCH /api/boutique": { ...boutique, plafondRemisePct: 10 },
    });
    renderWithProviders(<SettingsScreen />);

    await userEvent.click(
      await screen.findByRole("button", { name: "Augmenter le plafond de 5 %" }),
    );

    await waitFor(() => expect(screen.getByText("10 %")).toBeInTheDocument());
    expect(calls.find((call) => call.method === "PATCH")?.body).toEqual({
      plafondRemisePct: 10,
    });
  });

  it("révoquer un autre appareil envoie actif: false", async () => {
    stubSystemTheme(false);
    const { calls } = stubApi({
      "GET /api/boutique": boutique,
      "GET /api/devices": devices,
      "PATCH /api/devices/d2": { ...devices[1], actif: false },
    });
    renderWithProviders(<SettingsScreen />);

    await userEvent.click(await screen.findByRole("button", { name: "Révoquer" }));

    await waitFor(() =>
      expect(calls.find((call) => call.method === "PATCH")?.body).toEqual({
        actif: false,
      }),
    );
  });

  it("l'interrupteur « Mode sombre » change le thème et le retient", async () => {
    stubSystemTheme(false);
    currentUser = vendeur;
    stubApi({});
    renderWithProviders(<SettingsScreen />);

    const toggle = screen.getByRole("switch", { name: "Mode sombre" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    await userEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement).toHaveClass("dark");
  });

  it("le vendeur n'a ni boutique, ni appareils, ni utilisateurs", () => {
    stubSystemTheme(false);
    currentUser = vendeur;
    stubApi({});
    renderWithProviders(<SettingsScreen />);

    expect(screen.queryByText("Appareils")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Utilisateurs/ })).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Changer mon mot de passe/ }),
    ).toBeInTheDocument();
  });
});
