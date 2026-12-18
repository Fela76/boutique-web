import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { StockItem, StockSummary } from "../api/schemas";
import { StockScreen } from "./StockScreen";

const summary: StockSummary = {
  valeurTotale: 620000,
  produits: 14,
  etats: { normal: 9, faible: 3, epuise: 1, negatif: 1 },
  bientotPerimes: 2,
  aCommander: 5,
  parCategorie: [
    { categoryId: "c1", nom: "Hygiène", produits: 10, valeur: 500000 },
    { categoryId: null, nom: "Sans catégorie", produits: 4, valeur: 120000 },
  ],
};

function item(
  partial: Partial<StockItem> & { productId: string; nom: string },
): StockItem {
  return {
    unite: { id: "u", nom: "pièce", decimale: false },
    categorie: { id: "c1", nom: "Hygiène" },
    fournisseurId: null,
    stock: 34,
    seuilAlerte: 5,
    etat: "NORMAL",
    bientotPerime: false,
    datePeremption: null,
    valeur: 34000,
    conditionnements: [{ id: "k1", nom: "Carton", quantiteBase: 24 }],
    ...partial,
  };
}

const savon = item({ productId: "p1", nom: "Savon Lux" });
const yaourt = item({
  productId: "p2",
  nom: "Yaourt",
  stock: 3,
  seuilAlerte: 5,
  etat: "FAIBLE",
  bientotPerime: true,
  datePeremption: "2026-12-15",
  conditionnements: [],
});

function setup(searchParams = "", items: StockItem[] = [savon, yaourt]) {
  const api = stubApi({
    "GET /api/stock/summary": summary,
    "GET /api/stock": () => pageOf(items, { page: 1, total: items.length }),
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams}>
      <StockScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const stockCalls = (calls: { url: string }[]) =>
  calls
    .filter((call) => /^\/api\/stock(\?|$)/.test(call.url))
    .map((call) => new URL(call.url, "http://x"));
const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("StockScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("montre la valeur du stock et ce qui presse", async () => {
    setup();

    expect(
      await screen.findByText("620 000 GNF".replace(" ", " "), { exact: false }),
    ).toBeInTheDocument();
    expect(screen.getByText("14 produits actifs")).toBeInTheDocument();
    expect(
      screen.getByText("5 à réapprovisionner · 2 bientôt périmés"),
    ).toBeInTheDocument();
  });

  it("détaille la valeur par catégorie", async () => {
    setup();

    const section = (await screen.findByText("Par catégorie")).closest(
      "div",
    ) as HTMLElement;
    expect(within(section).getByText("Hygiène")).toBeInTheDocument();
    expect(plain(within(section).getByText(/500\s000/).textContent)).toBe("500 000 GNF");
    expect(within(section).getByText("Sans catégorie")).toBeInTheDocument();
  });

  it("propose les raccourcis : À commander (avec son nombre), Inventaire, Mouvements, Sortie", async () => {
    setup();

    const link = (name: RegExp) => screen.getByRole("link", { name });
    await screen.findByText("14 produits actifs");
    expect(link(/À commander/)).toHaveAttribute("href", "/stock/a-commander");
    expect(link(/À commander/)).toHaveTextContent("5 produits");
    expect(link(/Inventaire/)).toHaveAttribute("href", "/stock/inventaires");
    expect(link(/Mouvements/)).toHaveAttribute("href", "/stock/mouvements");
    expect(link(/Sortie hors vente/)).toHaveAttribute("href", "/stock/sortie");
  });

  it("liste les produits : équivalent en cartons, seuil, stock et état", async () => {
    setup();

    const row = (await screen.findByText("Savon Lux")).closest("a") as HTMLElement;
    expect(row).toHaveAttribute("href", "/produits/fiche?id=p1");
    expect(within(row).getByText("1 carton + 10 pièces · seuil 5")).toBeInTheDocument();
    expect(within(row).getByText("34 pièces")).toBeInTheDocument();
    expect(within(row).getByText("Normal")).toBeInTheDocument();

    const faible = screen.getByText("Yaourt").closest("a") as HTMLElement;
    expect(within(faible).getByText("Stock faible")).toBeInTheDocument();
    expect(within(faible).getByText("Périme le 15/12/2026")).toBeInTheDocument();
    expect(within(faible).queryByText(/carton/)).not.toBeInTheDocument();
  });

  it("interroge l'API : le dernier produit ajouté d'abord, 20 par page", async () => {
    const { calls } = setup();
    await screen.findByText("Savon Lux");

    expect(Object.fromEntries(stockCalls(calls)[0]?.searchParams ?? [])).toEqual({
      sortBy: "createdAt",
      sortOrder: "desc",
      page: "1",
      limit: "20",
    });
  });

  it("recherche, catégorie, état et péremption de l'adresse partent vers l'API", async () => {
    const { calls } = setup("?q=savon&categorie=c1&etat=FAIBLE&peremption=bientot");
    await screen.findByText("Savon Lux");

    await waitFor(() => {
      const last = stockCalls(calls).at(-1);
      expect(Object.fromEntries(last?.searchParams ?? [])).toMatchObject({
        search: "savon",
        categoryId: "c1",
        etatStock: "FAIBLE",
        bientotPerime: "true",
      });
    });
  });

  it("le filtre Catégorie propose celles du résumé, sans « Sans catégorie »", async () => {
    setup();
    await screen.findByText("Savon Lux");

    await userEvent.click(screen.getByRole("button", { name: /Filtres/ }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Hygiène" })).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", { name: "Sans catégorie" }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Bientôt périmé" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Stock négatif" }),
    ).toBeInTheDocument();
  });

  it("aucun produit : message simple", async () => {
    setup("", []);

    expect(await screen.findByText("Aucun produit pour le moment.")).toBeInTheDocument();
  });
});
