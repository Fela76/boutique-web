import userEvent from "@testing-library/user-event";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Packaging, Product } from "../api/schemas";
import { ProductDetailScreen } from "./ProductDetailScreen";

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
const vendeur: SessionUser = {
  ...admin,
  role: "VENDEUR",
  permissions: ["products.read", "sales.create"],
};

const savon: Product = {
  id: "p1",
  nom: "Savon Lux 125 g",
  unite: { id: "u", nom: "pièce", decimale: false },
  categorie: { id: "c1", nom: "Hygiène" },
  fournisseurId: null,
  prixVente: null,
  prixMin: 2500,
  prixGros: null,
  prixMinGros: null,
  prixAchat: 1800,
  coutRevient: 2000,
  seuilAlerte: 5,
  datePeremption: "2027-03-31",
  codeBarres: "6001234567890",
  codeInterne: false,
  actif: true,
  stock: 34,
  etatStock: "NORMAL",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const carton: Packaging = {
  id: "k1",
  nom: "Carton",
  quantiteBase: 24,
  prixVente: null,
  prixMin: 58000,
  prixGros: null,
  prixMinGros: null,
  prixParUnite: null,
  codeBarres: null,
};

/** Ce que l'API renvoie à un vendeur : jamais les coûts. */
function withoutCosts(product: Product): Product {
  const hidden = structuredClone(product);
  delete hidden.prixAchat;
  delete hidden.coutRevient;
  return hidden;
}

function setup(product: Product, packagings: Packaging[] = [carton]) {
  stubApi({
    "GET /api/products/p1": product,
    "GET /api/products/p1/packagings": packagings,
  });
  renderWithProviders(<ProductDetailScreen id="p1" />);
}

describe("ProductDetailScreen", () => {
  beforeEach(() => {
    currentUser = admin;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("montre le produit, son prix minimum et celui de ses conditionnements", async () => {
    setup(savon);

    expect(
      await screen.findByRole("heading", { name: "Savon Lux 125 g" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Hygiène · vendu en pièce/)).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Minimum/ })).toHaveTextContent("2 500 GNF");
    expect(await screen.findByText("Carton (24)")).toBeInTheDocument();
    expect(screen.getByText("Détail min. 58 000 GNF")).toBeInTheDocument();
  });

  it("montre les deux tarifs, détail et gros, pour la pièce et pour chaque conditionnement", async () => {
    setup(
      { ...savon, prixMin: 2500, prixVente: 2700, prixMinGros: 2200, prixGros: 2400 },
      [{ ...carton, prixMin: 58000, prixMinGros: 52000 }],
    );

    await screen.findByRole("heading", { name: "Savon Lux 125 g" });
    const minimum = screen.getByRole("row", { name: /Minimum/ });
    expect(minimum).toHaveTextContent("2 500 GNF");
    expect(minimum).toHaveTextContent("2 200 GNF");
    const conseille = screen.getByRole("row", { name: /Conseillé/ });
    expect(conseille).toHaveTextContent("2 700 GNF");
    expect(conseille).toHaveTextContent("2 400 GNF");
    expect(
      await screen.findByText("Détail min. 58 000 GNF · Gros min. 52 000 GNF"),
    ).toBeInTheDocument();
  });

  it("exprime le stock en conditionnements : 34 pièces = 1 carton + 10 pièces", async () => {
    setup(savon);

    expect(await screen.findByText("34 pièces")).toBeInTheDocument();
    expect(await screen.findByText("= 1 carton + 10 pièces")).toBeInTheDocument();
    expect(screen.getByText("Normal")).toBeInTheDocument();
    expect(screen.getByText("Seuil d'alerte : 5")).toBeInTheDocument();
    expect(screen.getByText("Périme le 31/03/2027")).toBeInTheDocument();
    expect(screen.getByText("6001234567890")).toBeInTheDocument();
  });

  it("l'admin peut ouvrir les mouvements de stock du produit", async () => {
    setup(savon);

    expect(
      await screen.findByRole("link", { name: /Voir les mouvements de stock/ }),
    ).toHaveAttribute("href", "/stock/mouvements?produit=p1");
  });

  it("le vendeur n'a pas le lien vers les mouvements de stock", async () => {
    currentUser = vendeur;
    setup(withoutCosts(savon));

    await screen.findByText("34 pièces");
    expect(
      screen.queryByRole("link", { name: /Voir les mouvements de stock/ }),
    ).not.toBeInTheDocument();
  });

  it("l'admin corrige le stock : la feuille s'ouvre, puis un message confirme", async () => {
    stubApi({
      "GET /api/products/p1": savon,
      "GET /api/products/p1/packagings": [carton],
      "POST /api/stock/corrections": {
        ecart: -4,
        valeurEcart: -8000,
        mouvement: { id: "m1" },
      },
    });
    renderWithProviders(<ProductDetailScreen id="p1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Corriger" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Stock compté"), "30");
    await userEvent.click(within(dialog).getByRole("radio", { name: "Comptage" }));
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Enregistrer la correction" }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Stock corrigé · mouvement enregistré",
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("le vendeur n'a pas le bouton « Corriger le stock »", async () => {
    currentUser = vendeur;
    setup(withoutCosts(savon));

    await screen.findByText("34 pièces");
    expect(screen.queryByRole("button", { name: "Corriger" })).not.toBeInTheDocument();
  });

  it("l'admin voit le prix d'achat et le coût de revient", async () => {
    setup(savon);

    const section = (await screen.findByText("Coût réel (transport compris)")).closest(
      "dl",
    ) as HTMLElement;
    expect(within(section).getByText("1 800 GNF")).toBeInTheDocument();
    expect(within(section).getByText("2 000 GNF")).toBeInTheDocument();
    // Pas de marge sur la fiche : sans prix de vente, elle se connaît à la vente.
    expect(within(section).queryByText("Marge")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Modifier" })).toHaveAttribute(
      "href",
      "/produits/fiche/modifier?id=p1",
    );
  });

  it("sans prix minimum, la fiche le dit", async () => {
    setup({ ...savon, prixMin: null }, []);

    await screen.findByRole("heading", { name: "Savon Lux 125 g" });
    expect(screen.getByRole("row", { name: /Minimum/ })).toHaveTextContent("—");
    expect(screen.getAllByText("Comme le détail")).toHaveLength(2);
  });

  it("le vendeur ne voit ni coûts ni marge, ni le bouton Modifier", async () => {
    currentUser = vendeur;
    setup(withoutCosts(savon));

    await screen.findByRole("heading", { name: "Savon Lux 125 g" });
    expect(screen.queryByText("Coût réel (transport compris)")).not.toBeInTheDocument();
    expect(screen.queryByText("Prix d'achat")).not.toBeInTheDocument();
    expect(screen.queryByText("Marge")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Modifier" })).not.toBeInTheDocument();
  });

  it("signale un produit désactivé, un stock épuisé et un produit sans catégorie", async () => {
    setup({ ...savon, actif: false, categorie: null, stock: 0, etatStock: "EPUISE" }, []);

    expect(await screen.findByText("Produit désactivé")).toBeInTheDocument();
    expect(screen.getByText(/Sans catégorie/)).toBeInTheDocument();
    expect(screen.getByText("Épuisé")).toBeInTheDocument();
    expect(screen.queryByText(/Vente en gros/)).not.toBeInTheDocument();
  });

  it("produit introuvable : message clair", async () => {
    stubApi({
      "GET /api/products/p1": apiError(404, "NOT_FOUND", "Produit introuvable."),
      "GET /api/products/p1/packagings": apiError(
        404,
        "NOT_FOUND",
        "Produit introuvable.",
      ),
    });
    renderWithProviders(<ProductDetailScreen id="p1" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Produit introuvable.");
  });
});
