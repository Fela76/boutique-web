import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import { renderWithProviders } from "@/test/render";
import type { Dashboard } from "../api/schemas";
import { AccueilDesktop } from "./AccueilDesktop";

vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({
    data: {
      id: "u1",
      nom: "Fatou",
      role: "ADMIN",
      boutiqueId: "b1",
      deviceId: null,
      mustChangePassword: false,
      permissions: [...PERMISSION_KEYS],
    },
  }),
}));

const data: Dashboard = {
  date: "2026-12-02",
  ventes: { nombre: 12, total: 450_000, credit: 60_000 },
  encaisse: 400_000,
  remboursements: 10_000,
  beneficeEstime: 120_000,
  depenses: 30_000,
  aSurveiller: { stockFaible: 4, epuises: 2, bientotPerimes: 0, ventesAVerifier: 0 },
  dernieresVentes: [],
};

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("AccueilDesktop (tablette et ordinateur)", () => {
  it("titre, actions et les quatre chiffres du jour", () => {
    renderWithProviders(
      <AccueilDesktop greeting="Bonjour, Fatou" data={data} failed={false} />,
    );

    expect(screen.getByRole("heading", { name: "Tableau de bord" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ajouter un produit" })).toHaveAttribute(
      "href",
      "/produits/ajouter",
    );
    expect(
      screen.queryByRole("link", { name: "Nouvelle vente" }),
    ).not.toBeInTheDocument();
    for (const [label, amount] of [
      ["Ventes", "450 000 GNF"],
      ["Encaissé", "400 000 GNF"],
      ["Bénéfice estimé", "120 000 GNF"],
      ["Dépenses", "30 000 GNF"],
    ] as const) {
      const card = screen.getByText(label, { selector: "p" }).parentElement
        ?.parentElement as HTMLElement;
      expect(plain(card.textContent)).toContain(amount);
    }
  });

  it("avec la carte Stock, ses alertes ne sont pas répétées en liste", () => {
    renderWithProviders(
      <AccueilDesktop
        greeting="Bonjour"
        data={data}
        failed={false}
        stock={<p>Carte stock</p>}
      />,
    );

    expect(screen.getByText("Carte stock")).toBeInTheDocument();
    expect(screen.queryByText("Épuisés")).not.toBeInTheDocument();
    expect(
      screen.getByText("Ventes à vérifier", { selector: "span" }),
    ).toBeInTheDocument();
  });

  it("une erreur de chargement est dite", () => {
    renderWithProviders(<AccueilDesktop greeting="Bonjour" data={undefined} failed />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Impossible de charger les chiffres du jour.",
    );
  });
});
