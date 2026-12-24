import "fake-indexeddb/auto";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { ToCompleteScreen } from "./ToCompleteScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: admin }),
}));

const admin: SessionUser = {
  id: "u1",
  nom: "Fatou",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};

const item = {
  id: "p1",
  nom: "Biscuit",
  imageUrl: null,
  unite: "pièce",
  stock: 12,
  seuilAlerte: 0,
  raisons: ["SANS_PRIX_ACHAT", "AJOUT_PAR_VENDEUR"],
  ajoutePar: "Vendeur 1",
  ajouteLe: "2026-12-24T10:00:00.000Z",
};

describe("ToCompleteScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("liste les produits avec ce qu'il reste à faire et qui les a ajoutés", async () => {
    stubApi({
      "GET /api/quick-add/to-complete": pageOf([item], { page: 1, total: 1 }),
      "GET /api/quick-add/settings": { seuilParDefaut: 5 },
    });
    renderWithProviders(<ToCompleteScreen />);
    expect(await screen.findByText("Biscuit")).toBeInTheDocument();
    expect(screen.getAllByText("Prix d'achat à renseigner").length).toBeGreaterThan(0);
    expect(screen.getByText(/ajouté par Vendeur 1/)).toBeInTheDocument();
    expect(screen.getByLabelText("M'avertir quand il reste")).toHaveValue("5");
  });

  it("« C'est bon » retire le produit de la liste", async () => {
    const api = stubApi({
      "GET /api/quick-add/to-complete": pageOf([item], { page: 1, total: 1 }),
      "GET /api/quick-add/settings": { seuilParDefaut: 0 },
      "POST /api/quick-add/to-complete/p1/seen": { id: "p1" },
    });
    renderWithProviders(<ToCompleteScreen />);
    await userEvent.click(await screen.findByRole("button", { name: "C'est bon" }));
    await waitFor(() =>
      expect(api.calls.some((c) => c.url.endsWith("/p1/seen"))).toBe(true),
    );
  });

  it("dit que tout est à jour quand la liste est vide", async () => {
    stubApi({
      "GET /api/quick-add/to-complete": pageOf([], { page: 1, total: 0 }),
      "GET /api/quick-add/settings": { seuilParDefaut: 0 },
    });
    renderWithProviders(<ToCompleteScreen />);
    expect(await screen.findByText(/tous vos produits sont à jour/)).toBeInTheDocument();
  });
});
