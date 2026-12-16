import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { newLine } from "../lib/purchase-draft";
import { PurchaseForm } from "./PurchaseForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const savon = {
  id: "p1",
  nom: "Savon Lux",
  unite: { id: "u", nom: "pièce", decimale: false },
  stock: 3,
  coutRevient: 2000,
};
const riz = {
  id: "p2",
  nom: "Riz en vrac",
  unite: { id: "u2", nom: "kg", decimale: true },
  stock: 20,
};
const carton = { id: "k1", nom: "Carton", quantiteBase: 24 };

const created = {
  id: "a9",
  numero: "ACH-0009",
  date: "2026-12-02",
  fournisseur: null,
  fournisseurLibre: null,
  totalMarchandise: 2_520_000,
  paye: 0,
  resteDu: 2_520_000,
  statutPaiement: "NON_PAYE",
  statutReception: "EN_ATTENTE",
  produits: 1,
  createdAt: "2026-12-02T09:00:00.000Z",
  notes: null,
  creePar: "Fodé",
  lignes: [],
  paiements: [],
  receptions: [],
};

function setup(extra: Record<string, unknown> = {}, initial = false) {
  const api = stubApi({
    "GET /api/suppliers": pageOf([{ id: "s1", nom: "Grossiste Diallo", actif: true }], {
      page: 1,
      total: 1,
    }),
    "GET /api/products": pageOf([savon, riz], { page: 1, total: 2 }),
    "GET /api/products/p1/packagings": [carton],
    "GET /api/products/p2/packagings": [],
    "POST /api/purchases": created,
    ...extra,
  });
  renderWithProviders(
    <PurchaseForm
      {...(initial
        ? {
            initialLines: [
              newLine(savon, [carton], { packagingId: "k1", nb: "10", cout: "252000" }),
            ],
          }
        : {})}
    />,
  );
  return api;
}

async function addProduct(name: string): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: "Ajouter un produit" }));
  const dialog = await screen.findByRole("dialog");
  await userEvent.click(
    await within(dialog).findByRole("button", { name: new RegExp(name) }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}

const posts = (calls: { method: string; url: string }[]) =>
  calls.filter((c) => c.method === "POST" && c.url === "/api/purchases");
const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("PurchaseForm", () => {
  beforeEach(() => push.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("ajoute un produit, le choisit en carton, et dit ce qui entre en stock, le prix par pièce et le total", async () => {
    setup();
    await addProduct("Savon Lux");

    await userEvent.selectOptions(screen.getByLabelText("Acheté par"), "k1");
    await userEvent.type(screen.getByLabelText("Combien de cartons ?"), "10");
    await userEvent.type(
      screen.getByLabelText("Prix payé pour 1 carton (GNF)"),
      "252000",
    );

    const valueOf = (label: string) =>
      plain(screen.getByText(label).nextElementSibling?.textContent ?? "");
    expect(valueOf("Entre dans le stock")).toBe("240 pièces");
    expect(valueOf("Prix d'achat par pièce")).toBe("10 500 GNF");
    expect(valueOf("Total à payer")).toBe("2 520 000 GNF");
    expect(
      plain(screen.getByText("Total de l'achat").nextElementSibling?.textContent ?? ""),
    ).toBe("2 520 000 GNF");
  });

  it("enregistre l'achat et ouvre son détail", async () => {
    const { calls } = setup({}, true);

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));

    await waitFor(() => expect(push).toHaveBeenCalled());
    // L'identifiant de l'achat est créé sur l'appareil, et c'est sa fiche qui s'ouvre.
    const sent = posts(calls)[0] as unknown as { body: { id: string } };
    expect(push).toHaveBeenCalledWith(`/achats/fiche?id=${sent.body.id}`);
    expect(posts(calls)[0]).toMatchObject({
      body: {
        lignes: [
          {
            productId: "p1",
            packagingId: "k1",
            nbConditionnements: 10,
            coutConditionnement: 252000,
          },
        ],
      },
    });
  });

  it("aucune ligne : rien n'est envoyé", async () => {
    const { calls } = setup();

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ajoutez au moins un produit.",
    );
    expect(posts(calls)).toEqual([]);
  });

  it("une ligne incomplète est signalée sur la ligne, rien n'est envoyé", async () => {
    const { calls } = setup();
    await addProduct("Savon Lux");

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));

    expect(await screen.findByText("Indiquez la quantité.")).toBeInTheDocument();
    expect(posts(calls)).toEqual([]);
  });

  it("un conditionnement ne se compte pas en décimales", async () => {
    setup({}, true);
    const field = screen.getByLabelText("Combien de cartons ?");

    await userEvent.clear(field);
    await userEvent.type(field, "2,5");

    expect(field).toHaveValue("25");
  });

  it("à l'unité de base d'un produit au poids, la virgule est permise", async () => {
    setup();
    await addProduct("Riz en vrac");

    await userEvent.type(screen.getByLabelText("Combien de kg ?"), "42,5");

    expect(screen.getByLabelText("Combien de kg ?")).toHaveValue("42,5");
  });

  it("avertit sans bloquer quand l'achat n'est pas soldé et n'a pas de fiche fournisseur (RG-23)", async () => {
    const { calls } = setup({}, true);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Sans fiche fournisseur, le reste à payer ne pourra pas être suivi.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));

    await waitFor(() => expect(posts(calls)).toHaveLength(1));
  });

  it("tout payé : plus d'avertissement ; le moyen de paiement apparaît", async () => {
    setup({}, true);
    expect(
      screen.queryByRole("radiogroup", { name: "Payé comment ?" }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "Tout" }));

    expect(
      screen.getByRole("radiogroup", { name: "Payé comment ?" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Sans fiche fournisseur/)).not.toBeInTheDocument();
  });

  it("achat direct : arrivé et payé par défaut, tout part en une fois", async () => {
    const { calls } = setup();
    await addProduct("Savon Lux");
    await userEvent.type(screen.getByLabelText("Combien de pièces ?"), "10");
    await userEvent.type(screen.getByLabelText("Prix payé pour 1 pièce (GNF)"), "1000");
    await userEvent.type(
      screen.getByLabelText("Date de péremption (facultatif)"),
      "2027-03-31",
    );
    await userEvent.type(screen.getByLabelText("Transport et frais (GNF)"), "500");

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));

    await waitFor(() => expect(posts(calls)).toHaveLength(1));
    expect(posts(calls)[0]).toMatchObject({
      body: {
        lignes: [{ productId: "p1", datePeremption: "2027-03-31" }],
        paiement: { montant: 10_000, moyen: "ESPECES" },
        reception: { frais: 500 },
      },
    });
  });

  it("une commande (À commander) : ni arrivée ni payée tant qu'on ne le dit pas", async () => {
    const { calls } = setup({}, true);

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));

    await waitFor(() => expect(posts(calls)).toHaveLength(1));
    expect(posts(calls)[0]).not.toHaveProperty("body.paiement");
    expect(posts(calls)[0]).not.toHaveProperty("body.reception");
  });

  it("envoie le paiement partiel avec son moyen", async () => {
    const { calls } = setup({}, true);
    await userEvent.click(screen.getByRole("radio", { name: "Une partie" }));
    await userEvent.type(screen.getByLabelText("Montant payé (GNF)"), "500000");
    await userEvent.click(screen.getByRole("radio", { name: "Orange Money" }));

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));

    await waitFor(() => expect(posts(calls)).toHaveLength(1));
    expect(posts(calls)[0]).toMatchObject({
      body: { paiement: { montant: 500000, moyen: "ORANGE_MONEY" } },
    });
  });

  it("payer plus que le total est refusé avant l'envoi", async () => {
    const { calls } = setup({}, true);
    await userEvent.click(screen.getByRole("radio", { name: "Une partie" }));
    await userEvent.type(screen.getByLabelText("Montant payé (GNF)"), "3000000");

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("dépasse le total");
    expect(posts(calls)).toEqual([]);
  });

  it("choisit un fournisseur : le nom libre disparaît, la fiche part avec l'achat", async () => {
    const { calls } = setup({}, true);
    expect(screen.getByLabelText("Ou écrivez un nom")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Chez qui/ }));
    const dialog = await screen.findByRole("dialog", {
      name: "Chez qui avez-vous acheté ?",
    });
    await userEvent.click(
      await within(dialog).findByRole("button", { name: "Grossiste Diallo" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    expect(screen.queryByLabelText("Ou écrivez un nom")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));
    await waitFor(() => expect(posts(calls)).toHaveLength(1));
    expect(posts(calls)[0]).toMatchObject({ body: { supplierId: "s1" } });
  });

  it("un nom libre part avec l'achat", async () => {
    const { calls } = setup({}, true);
    await userEvent.type(screen.getByLabelText("Ou écrivez un nom"), "Marché de Madina");

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));

    await waitFor(() => expect(posts(calls)).toHaveLength(1));
    expect(posts(calls)[0]).toMatchObject({
      body: { fournisseurLibre: "Marché de Madina" },
    });
  });

  it("retire une ligne", async () => {
    setup({}, true);

    await userEvent.click(screen.getByRole("button", { name: "Retirer Savon Lux" }));

    expect(screen.queryByText("Savon Lux", { selector: "h3" })).not.toBeInTheDocument();
  });

  it("une erreur de l'API est dite, sans quitter le formulaire", async () => {
    setup({ "POST /api/purchases": apiError(500, "INTERNAL", "Erreur") }, true);

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer l'achat" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible d'enregistrer l'achat.",
    );
    expect(push).not.toHaveBeenCalled();
  });
});
