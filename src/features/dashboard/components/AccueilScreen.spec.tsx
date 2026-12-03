import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Dashboard } from "../api/schemas";
import { AccueilScreen } from "./AccueilScreen";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));

let currentUser: SessionUser;
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: currentUser }),
}));

const base: SessionUser = {
  id: "u1",
  nom: "Fatou",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};

const dashboard: Dashboard = {
  date: "2026-12-02",
  ventes: { nombre: 12, total: 450_000, credit: 60_000 },
  encaisse: 400_000,
  remboursements: 10_000,
  beneficeEstime: 120_000,
  depenses: 30_000,
  aSurveiller: { stockFaible: 4, epuises: 2, bientotPerimes: 0, ventesAVerifier: 3 },
  dernieresVentes: [
    {
      id: "s1",
      numero: "A1-000042",
      statut: "VALIDEE",
      total: 15_000,
      occurredAt: "2026-12-02T09:15:00.000Z",
    },
    {
      id: "s2",
      numero: "A1-000041",
      statut: "ANNULEE",
      total: 4_000,
      occurredAt: "2026-12-02T08:00:00.000Z",
    },
  ],
};

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("AccueilScreen", () => {
  beforeEach(() => replace.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("salue l'administrateur et montre les ventes du jour", async () => {
    currentUser = base;
    stubApi({ "GET /api/reports/dashboard": dashboard });
    renderWithProviders(<AccueilScreen />);

    expect(screen.getByRole("heading", { name: "Ventes du jour" })).toBeInTheDocument();
    expect(screen.getByText(/^(Bonjour|Bonsoir), Fatou$/i)).toBeInTheDocument();
    expect(await screen.findByText("12 ventes aujourd'hui")).toBeInTheDocument();
    const card = (await screen.findByText("Ventes", { selector: "p" }))
      .parentElement as HTMLElement;
    expect(plain(card.textContent)).toContain("450 000 GNF");
    expect(replace).not.toHaveBeenCalled();
  });

  it("encaissé (avec les dettes remboursées), bénéfice estimé, crédit et dépenses", async () => {
    currentUser = base;
    stubApi({ "GET /api/reports/dashboard": dashboard });
    renderWithProviders(<AccueilScreen />);

    const figure = async (label: string) =>
      plain(((await screen.findByText(label)).parentElement as HTMLElement).textContent);
    expect(await figure("Encaissé")).toContain("400 000 GNF");
    expect(await figure("Encaissé")).toContain("dont 10 000 GNF de dettes remboursées");
    expect(await figure("Bénéfice estimé")).toContain("120 000 GNF");
    expect(await figure("Vendu à crédit")).toContain("60 000 GNF");
    expect(await figure("Dépenses du jour")).toContain("30 000 GNF");
  });

  it("actions rapides : Vendre et Historique", async () => {
    currentUser = base;
    stubApi({ "GET /api/reports/dashboard": dashboard });
    renderWithProviders(<AccueilScreen />);

    expect(screen.getByRole("link", { name: /Vendre/ })).toHaveAttribute(
      "href",
      "/vente",
    );
    expect(screen.getByRole("link", { name: /Historique/ })).toHaveAttribute(
      "href",
      "/ventes/historique",
    );
  });

  it("la cloche annonce les ventes à vérifier et mène à leur écran", async () => {
    currentUser = base;
    stubApi({ "GET /api/reports/dashboard": dashboard });
    renderWithProviders(<AccueilScreen />);

    const bell = await screen.findByRole("link", { name: "Ventes à vérifier : 3" });
    expect(bell).toHaveAttribute("href", "/ventes/a-verifier");
  });

  it("à surveiller : chaque ligne mène à son écran, avec son nombre", async () => {
    currentUser = base;
    stubApi({ "GET /api/reports/dashboard": dashboard });
    renderWithProviders(<AccueilScreen />);

    const faible = (await screen.findByText("Stock faible")).closest("a") as HTMLElement;
    expect(faible).toHaveAttribute("href", "/stock/a-commander");
    expect(within(faible).getByText("4 produits sous le seuil")).toBeInTheDocument();
    const epuises = screen.getByText("Épuisés").closest("a") as HTMLElement;
    expect(within(epuises).getByText("2 produits à zéro ou moins")).toBeInTheDocument();
    const verifier = screen
      .getByText("Ventes à vérifier", { selector: "span" })
      .closest("a") as HTMLElement;
    expect(verifier).toHaveAttribute("href", "/ventes/a-verifier");
    expect(within(verifier).getByText("3 après synchronisation")).toBeInTheDocument();
    const peremption = screen.getByText("Bientôt périmés").closest("a") as HTMLElement;
    expect(
      within(peremption).getByText("Aucun produit proche de la péremption"),
    ).toBeInTheDocument();
  });

  it("dernières ventes : numéro, total, et « Annulée » pour une vente annulée", async () => {
    currentUser = base;
    stubApi({ "GET /api/reports/dashboard": dashboard });
    renderWithProviders(<AccueilScreen />);

    const row = (await screen.findByText(/A1-000042/)).closest("a") as HTMLElement;
    expect(row).toHaveAttribute("href", "/ventes/s1");
    expect(plain(within(row).getByText(/15\s000/).textContent)).toBe("15 000 GNF");
    const cancelled = screen.getByText(/A1-000041/).closest("a") as HTMLElement;
    expect(within(cancelled).getByText("Annulée")).toBeInTheDocument();
  });

  it("une erreur de chargement est dite", async () => {
    currentUser = base;
    stubApi({ "GET /api/reports/dashboard": apiError(500, "INTERNAL", "Erreur") });
    renderWithProviders(<AccueilScreen />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible de charger les chiffres du jour.",
    );
  });

  it("envoie le vendeur sur la vente : il n'a pas d'accueil, et rien n'est demandé au serveur", async () => {
    currentUser = {
      ...base,
      role: "VENDEUR",
      permissions: ["sales.create", "reports.read-own"],
    };
    const { calls } = stubApi({});
    renderWithProviders(<AccueilScreen />);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/vente"));
    expect(calls.filter((c) => c.url.includes("/reports/dashboard"))).toEqual([]);
  });
});
