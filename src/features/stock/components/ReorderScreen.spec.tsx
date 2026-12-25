import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Reorder } from "../api/schemas";
import { ReorderScreen } from "./ReorderScreen";

const unit = { id: "u", nom: "pièce", decimale: false };

const reorder: Reorder = {
  produits: 3,
  total: 40000,
  groupes: [
    {
      fournisseurId: "s1",
      fournisseur: "Grossiste Diallo",
      produits: 2,
      total: 24000,
      lignes: [
        {
          productId: "p1",
          nom: "Savon Lux",
          unite: unit,
          stock: 3,
          seuilAlerte: 10,
          etat: "FAIBLE",
          proposition: {
            quantite: 1,
            conditionnement: { id: "k1", nom: "Carton", quantiteBase: 24 },
            quantiteBase: 24,
          },
          cout: 24000,
        },
        {
          productId: "p2",
          nom: "Riz",
          unite: { id: "u2", nom: "kg", decimale: true },
          stock: 0,
          seuilAlerte: 10,
          etat: "EPUISE",
          proposition: { quantite: 20, conditionnement: null, quantiteBase: 20 },
          cout: null,
        },
      ],
    },
    {
      fournisseurId: null,
      fournisseur: null,
      produits: 1,
      total: 16000,
      lignes: [
        {
          productId: "p3",
          nom: "Sucre",
          unite: unit,
          stock: 2,
          seuilAlerte: 10,
          etat: "FAIBLE",
          proposition: {
            quantite: 2,
            conditionnement: { id: "k2", nom: "Sac", quantiteBase: 10 },
            quantiteBase: 20,
          },
          cout: 16000,
        },
      ],
    },
  ],
};

function setup(searchParams = "", data: Reorder | Response = reorder) {
  const api = stubApi({ "GET /api/stock/reorder": data });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams}>
      <ReorderScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("ReorderScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("groupe par fournisseur, « Sans fournisseur » pour les autres", async () => {
    setup();

    const group = (await screen.findByText("Grossiste Diallo")).closest(
      "section, div.rounded-card",
    ) as HTMLElement;
    expect(group).not.toBeNull();
    expect(screen.getByText("Sans fournisseur")).toBeInTheDocument();
    expect(screen.getByText("3 produits sous le seuil")).toBeInTheDocument();
  });

  it("montre pour chaque produit le stock, le seuil et la quantité proposée", async () => {
    setup();

    const savon = (await screen.findByText("Savon Lux")).closest("li") as HTMLElement;
    expect(within(savon).getByText("Stock 3 · seuil 10")).toBeInTheDocument();
    expect(within(savon).getByText("1 carton")).toBeInTheDocument();
    expect(plain(within(savon).getByText(/24 pièces/).textContent)).toBe(
      "24 pièces · 24 000 GNF",
    );

    const sucre = screen.getByText("Sucre").closest("li") as HTMLElement;
    expect(within(sucre).getByText("2 sacs")).toBeInTheDocument();
  });

  it("sans conditionnement : la quantité à l'unité ; coût inconnu : pas de montant", async () => {
    setup();

    const riz = (await screen.findByText("Riz")).closest("li") as HTMLElement;

    expect(within(riz).getByText("20 kg")).toBeInTheDocument();
    expect(within(riz).queryByText(/GNF/)).not.toBeInTheDocument();
  });

  it("donne le coût estimé de chaque groupe", async () => {
    setup();
    await screen.findByText("Savon Lux");

    expect(plain(screen.getByText(/2 produits ·/).textContent)).toBe(
      "2 produits · 24 000 GNF",
    );
    expect(plain(screen.getByText(/1 produit ·/).textContent)).toBe(
      "1 produit · 16 000 GNF",
    );
  });

  it("la recherche part vers l'API à 2 caractères", async () => {
    const { calls } = setup("?q=sa");
    await screen.findByText("Savon Lux");

    await waitFor(() => {
      const searches = calls
        .filter((c) => c.url.startsWith("/api/stock/reorder"))
        .map((c) => new URL(c.url, "http://x").searchParams.get("search"));
      expect(searches).toContain("sa");
    });
  });

  it("rien à commander : message rassurant", async () => {
    setup("", { produits: 0, total: 0, groupes: [] });

    expect(await screen.findByText("Rien à commander")).toBeInTheDocument();
    expect(
      screen.getByText("Tous les produits sont au-dessus de leur seuil d'alerte."),
    ).toBeInTheDocument();
  });

  it("recherche sans résultat : le dit autrement", async () => {
    setup("?q=zzz", { produits: 0, total: 0, groupes: [] });

    expect(
      await screen.findByText("Aucun résultat pour cette recherche"),
    ).toBeInTheDocument();
  });

  it("une erreur de l'API : message et bouton Réessayer", async () => {
    setup("", apiError(500, "INTERNAL", "Erreur"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible de charger la liste.",
    );
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });

  it("imprimer : toute la liste, ou un seul fournisseur ; sans fournisseur, pas de ligne « Fournisseur »", async () => {
    const print = vi.fn();
    vi.stubGlobal("print", print);
    setup();
    await screen.findByText("Grossiste Diallo");

    await userEvent.click(screen.getByRole("button", { name: "Imprimer la liste" }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Fournisseur : Grossiste Diallo")).toBeInTheDocument();
    expect(screen.getAllByText("Sucre").length).toBeGreaterThan(1);
    window.dispatchEvent(new Event("afterprint"));
    await waitFor(() =>
      expect(
        screen.queryByText("Fournisseur : Grossiste Diallo"),
      ).not.toBeInTheDocument(),
    );

    await userEvent.click(
      screen.getByRole("button", { name: /Imprimer cette liste — Sans fournisseur/ }),
    );
    expect(print).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/^Fournisseur :/)).not.toBeInTheDocument();
    expect(screen.getAllByText("Sucre").length).toBeGreaterThan(1);
    expect(screen.getAllByText("Savon Lux")).toHaveLength(1);
  });
});
