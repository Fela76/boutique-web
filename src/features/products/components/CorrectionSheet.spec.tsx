import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Product } from "../api/schemas";
import { CorrectionSheet } from "./CorrectionSheet";

const savon: Product = {
  id: "p1",
  nom: "Savon Lux",
  unite: { id: "u", nom: "pièce", decimale: false },
  categorie: null,
  fournisseurId: null,
  prixVente: 2500,
  prixMin: null,
  prixGros: null,
  prixMinGros: null,
  prixAchat: 1800,
  coutRevient: 2000,
  seuilAlerte: 5,
  datePeremption: null,
  codeBarres: null,
  codeInterne: false,
  actif: true,
  stock: 34,
  etatStock: "NORMAL",
  createdAt: "2026-01-01T00:00:00.000Z",
};

function setup(product: Product = savon, extra: Record<string, object> = {}) {
  const onCorrected = vi.fn();
  const onClose = vi.fn();
  const api = stubApi({
    "POST /api/stock/corrections": {
      ecart: -4,
      valeurEcart: -8000,
      mouvement: { id: "m1" },
    },
    ...extra,
  });
  renderWithProviders(
    <CorrectionSheet
      product={product}
      open
      onClose={onClose}
      onCorrected={onCorrected}
    />,
  );
  return { api, onCorrected, onClose };
}

const save = () => screen.getByRole("button", { name: "Enregistrer la correction" });
const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("CorrectionSheet", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("montre le stock actuel et calcule l'écart pendant la saisie, avec sa valeur", async () => {
    setup();

    expect(screen.getByText("Savon Lux · stock actuel 34 pièces")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Stock compté"), "30");

    expect(plain(screen.getByText(/Écart/).textContent)).toBe("Écart : −4 · 8 000 GNF");
  });

  it("un excédent compté donne un écart positif ; un stock égal, pas de valeur", async () => {
    setup();
    const field = screen.getByLabelText("Stock compté");

    await userEvent.type(field, "36");
    expect(plain(screen.getByText(/Écart/).textContent)).toBe("Écart : +2 · 4 000 GNF");

    await userEvent.clear(field);
    await userEvent.type(field, "34");
    expect(plain(screen.getByText(/Écart/).textContent)).toBe("Écart : 0");
  });

  it("envoie la quantité comptée et le motif, puis prévient l'écran", async () => {
    const { api, onCorrected } = setup();
    await userEvent.type(screen.getByLabelText("Stock compté"), "30");
    await userEvent.click(screen.getByRole("radio", { name: "Comptage" }));

    await userEvent.click(save());

    await waitFor(() => expect(onCorrected).toHaveBeenCalled());
    expect(api.calls.find((call) => call.method === "POST")?.body).toEqual({
      productId: "p1",
      quantiteComptee: 30,
      motif: "COMPTAGE",
    });
    expect(onCorrected.mock.calls[0]?.[0]).toMatchObject({ ecart: -4 });
  });

  it("compter zéro est permis", async () => {
    const { api, onCorrected } = setup();
    await userEvent.type(screen.getByLabelText("Stock compté"), "0");
    await userEvent.click(screen.getByRole("radio", { name: "Produit manquant" }));

    await userEvent.click(save());

    await waitFor(() => expect(onCorrected).toHaveBeenCalled());
    expect(api.calls.find((call) => call.method === "POST")?.body).toMatchObject({
      quantiteComptee: 0,
    });
  });

  it("le stock compté et le motif sont obligatoires", async () => {
    const { api, onCorrected } = setup();

    await userEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Indiquez le stock compté.",
    );

    await userEvent.type(screen.getByLabelText("Stock compté"), "30");
    await userEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent("Choisissez un motif.");

    expect(api.calls.filter((call) => call.method === "POST")).toEqual([]);
    expect(onCorrected).not.toHaveBeenCalled();
  });

  it("« Autre » demande une précision, qui part avec la correction", async () => {
    const { api, onCorrected } = setup();
    await userEvent.type(screen.getByLabelText("Stock compté"), "30");
    await userEvent.click(screen.getByRole("radio", { name: "Autre" }));

    await userEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent("Précisez le motif.");

    await userEvent.type(
      screen.getByLabelText("Précision (obligatoire si « Autre »)"),
      "Carton compté deux fois",
    );
    await userEvent.click(save());

    await waitFor(() => expect(onCorrected).toHaveBeenCalled());
    expect(api.calls.find((call) => call.method === "POST")?.body).toMatchObject({
      motif: "AUTRE",
      precision: "Carton compté deux fois",
    });
  });

  it("une unité entière n'accepte pas de virgule", async () => {
    setup();
    const field = screen.getByLabelText("Stock compté");

    await userEvent.type(field, "2,5");

    expect(field).toHaveValue("25");
  });

  it("une erreur de l'API est dite, la feuille reste ouverte", async () => {
    const { onCorrected } = setup(savon, {
      "POST /api/stock/corrections": apiError(500, "INTERNAL", "Erreur"),
    });
    await userEvent.type(screen.getByLabelText("Stock compté"), "30");
    await userEvent.click(screen.getByRole("radio", { name: "Comptage" }));

    await userEvent.click(save());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible d’enregistrer la correction.",
    );
    expect(onCorrected).not.toHaveBeenCalled();
    expect(
      within(screen.getByRole("dialog")).getByText("Corriger le stock"),
    ).toBeInTheDocument();
  });
});
