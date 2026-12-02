import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { PurchaseDetail } from "../api/schemas";
import { PurchaseDetailScreen } from "./PurchaseDetailScreen";

const detail: PurchaseDetail = {
  id: "a1",
  numero: "ACH-0012",
  date: "2026-12-01",
  fournisseur: { id: "s1", nom: "Grossiste Diallo" },
  fournisseurLibre: null,
  totalMarchandise: 2_520_000,
  paye: 500_000,
  resteDu: 2_020_000,
  statutPaiement: "PARTIEL",
  statutReception: "PARTIEL",
  produits: 2,
  createdAt: "2026-12-01T09:00:00.000Z",
  notes: "Livraison de décembre",
  creePar: "Fodé",
  lignes: [
    {
      id: "l1",
      productId: "p1",
      nom: "Savon Lux",
      unite: "pièce",
      conditionnement: "Carton",
      nbConditionnements: 10,
      quantiteBaseParCond: 24,
      quantite: 240,
      quantiteRecue: 96,
      coutTotal: 2_520_000,
      coutUnitaire: 10_500,
    },
    {
      id: "l2",
      productId: "p2",
      nom: "Riz en vrac",
      unite: "kg",
      conditionnement: null,
      nbConditionnements: 42.5,
      quantiteBaseParCond: 1,
      quantite: 42.5,
      quantiteRecue: 0,
      coutTotal: 0,
      coutUnitaire: 0,
    },
  ],
  paiements: [
    {
      id: "y1",
      montant: 500_000,
      moyen: "ORANGE_MONEY",
      occurredAt: "2026-12-01T09:05:00.000Z",
    },
  ],
};

function setup(data: PurchaseDetail = detail) {
  stubApi({ "GET /api/purchases/a1": data });
  renderWithProviders(<PurchaseDetailScreen id="a1" />);
}

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("PurchaseDetailScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("montre le numéro, la date, le fournisseur et les états", async () => {
    setup();

    expect(await screen.findByRole("heading", { name: "ACH-0012" })).toBeInTheDocument();
    expect(screen.getByText("01/12/2026 · Grossiste Diallo")).toBeInTheDocument();
    expect(screen.getByText("Payé en partie")).toBeInTheDocument();
    expect(screen.getByText("Reçu en partie")).toBeInTheDocument();
  });

  it("total, payé et reste dû", async () => {
    setup();

    const total = (await screen.findByText("Total")).parentElement as HTMLElement;
    expect(plain(total.textContent)).toContain("2 520 000 GNF");
    expect(
      plain((screen.getByText("Reste dû").parentElement as HTMLElement).textContent),
    ).toContain("2 020 000 GNF");
  });

  it("chaque ligne : ce qui a été saisi en conditionnement, le total en unités, le coût et le reçu", async () => {
    setup();

    const row = (await screen.findByText("Savon Lux")).closest("li") as HTMLElement;
    expect(within(row).getByText(/10 Carton \(24\) = 240 pièce/)).toBeInTheDocument();
    expect(plain(within(row).getByText(/10\s500/).textContent)).toContain(
      "10 500 GNF / unité",
    );
    expect(within(row).getByText("Reçu 96 sur 240")).toBeInTheDocument();
    expect(plain(within(row).getByText(/2\s520\s000/).textContent)).toBe("2 520 000 GNF");

    const base = screen.getByText("Riz en vrac").closest("li") as HTMLElement;
    expect(within(base).getByText(/42,5 kg = 42,5 kg/)).toBeInTheDocument();
  });

  it("les paiements : moyen, date et montant", async () => {
    setup();

    const row = (await screen.findByText("Orange Money")).closest("li") as HTMLElement;
    expect(within(row).getByText(/01\/12\/2026 à 09:05/)).toBeInTheDocument();
    expect(plain(within(row).getByText(/500\s000/).textContent)).toBe("500 000 GNF");
  });

  it("les notes et l'auteur", async () => {
    setup();

    expect(await screen.findByText("Livraison de décembre")).toBeInTheDocument();
    expect(screen.getByText("Enregistré par Fodé")).toBeInTheDocument();
  });

  it("sans fiche fournisseur et pas soldé : le reste dû ne peut pas être suivi", async () => {
    setup({ ...detail, fournisseur: null, fournisseurLibre: "Marché de Madina" });

    expect(
      await screen.findByText(/le reste dû ne peut pas être suivi/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Marché de Madina/)).toBeInTheDocument();
  });

  it("un achat soldé n'a ni reste dû alarmant ni paiement à afficher s'il n'y en a pas", async () => {
    setup({
      ...detail,
      paye: 2_520_000,
      resteDu: 0,
      statutPaiement: "PAYE",
      paiements: [],
    });

    // « Payé » est à la fois l'état de l'achat et le titre du chiffre.
    expect(await screen.findAllByText("Payé")).toHaveLength(2);
    expect(screen.queryByText("Paiements")).not.toBeInTheDocument();
  });

  it("un achat inconnu : message clair", async () => {
    stubApi({
      "GET /api/purchases/a1": apiError(404, "NOT_FOUND", "Achat introuvable."),
    });
    renderWithProviders(<PurchaseDetailScreen id="a1" />);

    expect(await screen.findByText("Cet achat n'existe pas.")).toBeInTheDocument();
  });
});
