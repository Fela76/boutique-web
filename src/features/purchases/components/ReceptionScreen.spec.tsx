import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { PurchaseDetail } from "../api/schemas";
import { ReceptionScreen } from "./ReceptionScreen";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

function purchase(partial: Partial<PurchaseDetail> = {}): PurchaseDetail {
  return {
    id: "a1",
    numero: "ACH-0012",
    date: "2026-12-01",
    fournisseur: null,
    fournisseurLibre: null,
    totalMarchandise: 2_520_000,
    paye: 0,
    resteDu: 2_520_000,
    statutPaiement: "NON_PAYE",
    statutReception: "PARTIEL",
    produits: 2,
    createdAt: "2026-12-01T09:00:00.000Z",
    notes: null,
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
        quantiteRecue: 144,
        coutTotal: 2_520_000,
        coutUnitaire: 10_500,
      },
      {
        id: "l2",
        productId: "p2",
        nom: "Riz en vrac",
        unite: "kg",
        conditionnement: null,
        nbConditionnements: 50,
        quantiteBaseParCond: 1,
        quantite: 50,
        quantiteRecue: 0,
        coutTotal: 380_000,
        coutUnitaire: 7_600,
      },
      {
        id: "l3",
        productId: "p3",
        nom: "Déjà reçu",
        unite: "pièce",
        conditionnement: null,
        nbConditionnements: 5,
        quantiteBaseParCond: 1,
        quantite: 5,
        quantiteRecue: 5,
        coutTotal: 5_000,
        coutUnitaire: 1_000,
      },
    ],
    paiements: [],
    receptions: [],
    ...partial,
  };
}

function setup(data: PurchaseDetail = purchase(), extra: Record<string, unknown> = {}) {
  const api = stubApi({
    "GET /api/purchases/a1": data,
    "POST /api/purchases/a1/receptions": purchase({ statutReception: "RECU" }),
    ...extra,
  });
  renderWithProviders(<ReceptionScreen id="a1" />);
  return api;
}

const posts = (calls: { method: string }[]) => calls.filter((c) => c.method === "POST");

describe("ReceptionScreen", () => {
  beforeEach(() => push.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("liste les lignes qui restent à recevoir, pas celles déjà reçues", async () => {
    setup();

    expect(await screen.findByRole("heading", { name: "Savon Lux" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Riz en vrac" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Déjà reçu" })).not.toBeInTheDocument();
  });

  it("montre ce qui reste, et son équivalent en conditionnements", async () => {
    setup();

    expect(
      await screen.findByText(/Reste à recevoir : 96 pièce · soit 4 Carton/),
    ).toBeInTheDocument();
    expect(screen.getByText("Reste à recevoir : 50 kg")).toBeInTheDocument();
  });

  it("« Ligne complète » remplit tout ce qui reste en un geste", async () => {
    setup();
    await screen.findByRole("heading", { name: "Savon Lux" });

    // Chaque ligne a son bouton ; la première est celle du savon.
    await userEvent.click(
      screen.getAllByRole("button", { name: "Ligne complète" })[0] as HTMLElement,
    );

    expect(screen.getByLabelText("Reçu maintenant (pièce)")).toHaveValue("96");
    expect(screen.getByLabelText("Reçu maintenant (kg)")).toHaveValue("");
  });

  it("enregistre seulement les lignes remplies, avec frais et péremption", async () => {
    const { calls } = setup();
    await screen.findByRole("heading", { name: "Savon Lux" });
    await userEvent.click(
      screen.getAllByRole("button", { name: "Ligne complète" })[0] as HTMLElement,
    );
    await userEvent.type(
      screen.getAllByLabelText("Date de péremption")[0] as HTMLElement,
      "2027-03-31",
    );
    await userEvent.type(
      screen.getByLabelText("Frais de cette réception (GNF)"),
      "14400",
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer la réception" }),
    );

    await waitFor(() => expect(push).toHaveBeenCalledWith("/achats/a1"));
    expect(posts(calls)).toHaveLength(1);
    expect((calls.find((c) => c.method === "POST") as { body: unknown }).body).toEqual({
      frais: 14_400,
      lignes: [{ purchaseItemId: "l1", quantite: 96, datePeremption: "2027-03-31" }],
    });
  });

  it("aucune ligne remplie : rien n'est envoyé", async () => {
    const { calls } = setup();
    await screen.findByRole("heading", { name: "Savon Lux" });

    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer la réception" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("au moins une ligne");
    expect(posts(calls)).toEqual([]);
  });

  it("plus que ce qui reste : refusé sur la ligne, rien n'est envoyé", async () => {
    const { calls } = setup();
    await userEvent.type(await screen.findByLabelText("Reçu maintenant (pièce)"), "97");

    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer la réception" }),
    );

    expect(
      await screen.findByText("Plus que ce qui reste à recevoir."),
    ).toBeInTheDocument();
    expect(posts(calls)).toEqual([]);
  });

  it("l'API refuse un dépassement : le restant est annoncé", async () => {
    setup(purchase(), {
      "POST /api/purchases/a1/receptions": apiError(
        422,
        "RECEPTION_EXCEEDS_ORDERED",
        "Il ne reste que 90.",
        { restant: 90 },
      ),
    });
    await userEvent.type(await screen.findByLabelText("Reçu maintenant (pièce)"), "50");

    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer la réception" }),
    );

    expect(
      await screen.findByText(/dépasse ce qui reste à recevoir \(90\)/),
    ).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("tout est déjà reçu : le dit", async () => {
    setup(
      purchase({
        statutReception: "RECU",
        lignes: purchase().lignes.filter((l) => l.id === "l3"),
      }),
    );

    expect(await screen.findByText("Tout est déjà reçu.")).toBeInTheDocument();
  });

  it("un achat inconnu : message clair", async () => {
    stubApi({
      "GET /api/purchases/a1": apiError(404, "NOT_FOUND", "Achat introuvable."),
    });
    renderWithProviders(<ReceptionScreen id="a1" />);

    expect(await screen.findByText("Cet achat n'existe pas.")).toBeInTheDocument();
  });
});
