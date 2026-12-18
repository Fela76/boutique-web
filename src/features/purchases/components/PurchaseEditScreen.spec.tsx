import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { PurchaseDetail } from "../api/schemas";
import { PurchaseEditScreen } from "./PurchaseEditScreen";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn(), prefetch: vi.fn() }),
}));

const detail: PurchaseDetail = {
  id: "a1",
  numero: "ACH-0012",
  date: "2026-12-01",
  fournisseur: { id: "s1", nom: "Grossiste Diallo" },
  fournisseurLibre: null,
  totalMarchandise: 2_520_000,
  paye: 0,
  resteDu: 2_520_000,
  statutPaiement: "NON_PAYE",
  statutReception: "EN_ATTENTE",
  produits: 1,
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
      quantiteRecue: 0,
      coutTotal: 2_520_000,
      coutUnitaire: 10_500,
    },
  ],
  receptions: [],
  paiements: [],
};

const savon = {
  id: "p1",
  nom: "Savon Lux",
  unite: { id: "u", nom: "pièce", decimale: false },
  stock: 3,
  coutRevient: 2000,
};

function setup(data: PurchaseDetail = detail, extra: Record<string, unknown> = {}) {
  const api = stubApi({
    "GET /api/purchases/a1": data,
    "GET /api/products/p1": savon,
    "GET /api/products/p1/packagings": [{ id: "k1", nom: "Carton", quantiteBase: 24 }],
    "GET /api/suppliers": pageOf([{ id: "s1", nom: "Grossiste Diallo", actif: true }], {
      page: 1,
      total: 1,
    }),
    ...extra,
  });
  renderWithProviders(<PurchaseEditScreen id="a1" />);
  return api;
}

describe("PurchaseEditScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reprend les lignes de l'achat et envoie les corrections", async () => {
    const api = setup(detail, { "PUT /api/purchases/a1": detail });

    const quantity = await screen.findByDisplayValue("10");
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "4");
    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer les changements" }),
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/achats/fiche?id=a1"));
    const put = api.calls.find((call) => call.method === "PUT");
    expect(put?.body).toMatchObject({
      supplierId: "s1",
      lignes: [
        {
          productId: "p1",
          packagingId: "k1",
          nbConditionnements: 4,
          coutConditionnement: 252_000,
        },
      ],
    });
    expect(put?.body).not.toHaveProperty("paiement");
    expect(put?.body).not.toHaveProperty("reception");
  });

  it("un achat déjà reçu n'est plus modifiable", async () => {
    setup({
      ...detail,
      receptions: [{ id: "r1", date: "2026-12-02", frais: 0, lignes: [] }],
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("ne se modifie plus");
  });

  it("montre le refus du serveur", async () => {
    setup(detail, {
      "PUT /api/purchases/a1": apiError(
        409,
        "PURCHASE_NOT_EDITABLE",
        "Cet achat est déjà reçu.",
      ),
    });

    await screen.findByDisplayValue("10");
    await userEvent.click(
      screen.getByRole("button", { name: "Enregistrer les changements" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Cet achat est déjà reçu.",
    );
  });
});
