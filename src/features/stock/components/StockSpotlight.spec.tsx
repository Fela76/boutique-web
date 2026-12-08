import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { StockSummary } from "../api/schemas";
import { StockSpotlight } from "./StockSpotlight";

let currentUser: SessionUser;
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: currentUser }),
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

const summary: StockSummary = {
  valeurTotale: 2_450_000,
  produits: 18,
  etats: { normal: 12, faible: 3, epuise: 2, negatif: 1 },
  bientotPerimes: 0,
  aCommander: 6,
  parCategorie: [],
};

describe("StockSpotlight (écran Plus)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("montre la valeur, les épuisés (négatifs compris), le stock faible et les raccourcis", async () => {
    currentUser = admin;
    stubApi({ "GET /api/stock/summary": summary });
    renderWithProviders(<StockSpotlight />);

    expect(await screen.findByRole("link", { name: /Épuisés/ })).toHaveTextContent("3");
    expect(screen.getByRole("link", { name: /Stock faible/ })).toHaveTextContent("3");
    expect(screen.getByText(/2\s450\s000/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Valeur/ })).toHaveAttribute(
      "href",
      "/stock",
    );
    expect(screen.getByRole("link", { name: "Inventaire" })).toHaveAttribute(
      "href",
      "/stock/inventaires",
    );
  });

  it("sans réponse du serveur, les raccourcis restent", async () => {
    currentUser = admin;
    stubApi({ "GET /api/stock/summary": apiError(500, "INTERNAL", "Erreur") });
    renderWithProviders(<StockSpotlight />);

    expect(screen.getByRole("link", { name: "À commander" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Épuisés/ })).not.toBeInTheDocument();
  });

  it("rien sans le droit de voir le stock", () => {
    currentUser = { ...admin, role: "VENDEUR", permissions: ["sales.create"] };
    stubApi({});
    renderWithProviders(<StockSpotlight />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
