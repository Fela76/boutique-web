import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Product } from "../api/schemas";
import { ProductsScreen } from "./ProductsScreen";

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

function product(partial: Partial<Product> & { id: string; nom: string }): Product {
  return {
    unite: { id: "u", nom: "pièce", decimale: false },
    categorie: { id: "c1", nom: "Hygiène" },
    fournisseurId: null,
    prixVente: 2500,
    seuilAlerte: 5,
    datePeremption: null,
    codeBarres: null,
    codeInterne: false,
    actif: true,
    stock: 34,
    etatStock: "NORMAL",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

const savon = product({ id: "p1", nom: "Savon Lux 125 g" });
const eau = product({
  id: "p2",
  nom: "Eau 1,5 l",
  categorie: null,
  prixVente: 4000,
  stock: 3,
  etatStock: "FAIBLE",
});
const categories = [
  { id: "c1", nom: "Hygiène", actif: true, produits: 4 },
  { id: "c2", nom: "Ancienne", actif: false, produits: 0 },
];

function setup(
  options: { searchParams?: string; second?: Product[]; total?: number } = {},
) {
  const api = stubApi({
    "GET /api/products": (call) => {
      const page = Number(new URL(call.url, "http://x").searchParams.get("page"));
      return page === 2
        ? pageOf(options.second ?? [], { page: 2, total: options.total ?? 2, limit: 2 })
        : pageOf([savon, eau], { page: 1, total: options.total ?? 2, limit: 2 });
    },
    "GET /api/categories": categories,
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={options.searchParams ?? ""}>
      <ProductsScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const productCalls = (calls: { url: string }[]) =>
  calls
    .filter((call) => call.url.startsWith("/api/products"))
    .map((call) => new URL(call.url, "http://x"));

describe("ProductsScreen", () => {
  beforeEach(() => {
    currentUser = admin;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("liste les produits : prix, catégorie, stock et état", async () => {
    setup();
    const savonRow = (await screen.findByText("Savon Lux 125 g")).closest("a");
    expect(savonRow).toHaveAttribute("href", "/produits/p1");
    expect(within(savonRow as HTMLElement).getByText(/Hygiène/)).toBeInTheDocument();
    expect(within(savonRow as HTMLElement).getByText("34 pièces")).toBeInTheDocument();
    expect(within(savonRow as HTMLElement).getByText("En stock")).toBeInTheDocument();

    const eauRow = screen.getByText("Eau 1,5 l").closest("a") as HTMLElement;
    expect(within(eauRow).getByText(/Sans catégorie/)).toBeInTheDocument();
    expect(within(eauRow).getByText("Stock faible")).toBeInTheDocument();
    expect(screen.getByText("2 produits")).toBeInTheDocument();
    expect(screen.getByText("2 sur 2")).toBeInTheDocument();
  });

  it("interroge l'API : produits actifs, triés par nom, 20 par page", async () => {
    const { calls } = setup();
    await screen.findByText("Savon Lux 125 g");

    const [first] = productCalls(calls);
    expect(Object.fromEntries(first?.searchParams ?? [])).toEqual({
      actif: "true",
      sortBy: "nom",
      sortOrder: "asc",
      page: "1",
      limit: "20",
    });
  });

  it("cherche à partir de 2 caractères, après un court délai", async () => {
    const { calls } = setup();
    await screen.findByText("Savon Lux 125 g");

    await userEvent.type(
      screen.getByRole("searchbox", { name: "Nom ou code-barres" }),
      "sa",
    );
    await waitFor(() =>
      expect(
        productCalls(calls).some((url) => url.searchParams.get("search") === "sa"),
      ).toBe(true),
    );
  });

  it("filtre par état du stock depuis la feuille « Filtres »", async () => {
    const { calls } = setup();
    await screen.findByText("Savon Lux 125 g");

    await userEvent.click(screen.getByRole("button", { name: "Filtres" }));
    const sheet = screen.getByRole("dialog", { name: "Filtres" });
    // Les catégories désactivées ne sont pas proposées.
    expect(within(sheet).getByRole("button", { name: "Hygiène" })).toBeInTheDocument();
    expect(
      within(sheet).queryByRole("button", { name: "Ancienne" }),
    ).not.toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole("button", { name: "Stock faible" }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Appliquer" }));

    await waitFor(() =>
      expect(
        productCalls(calls).some((url) => url.searchParams.get("etatStock") === "FAIBLE"),
      ).toBe(true),
    );
  });

  it("« Désactivés » demande les produits inactifs", async () => {
    const { calls } = setup({ searchParams: "?statut=desactives" });
    await screen.findByText("Savon Lux 125 g");

    expect(productCalls(calls)[0]?.searchParams.get("actif")).toBe("false");
    expect(screen.getByLabelText("1 filtre actif")).toBeInTheDocument();
  });

  it("« Voir plus » ajoute la page suivante à la liste", async () => {
    const riz = product({ id: "p3", nom: "Riz 25 kg", prixVente: 250000 });
    const { calls } = setup({ second: [riz], total: 3 });
    await screen.findByText("Savon Lux 125 g");

    await userEvent.click(screen.getByRole("button", { name: "Voir plus · 2 sur 3" }));

    expect(await screen.findByText("Riz 25 kg")).toBeInTheDocument();
    expect(screen.getByText("Savon Lux 125 g")).toBeInTheDocument();
    expect(productCalls(calls).map((url) => url.searchParams.get("page"))).toEqual([
      "1",
      "2",
    ]);
    expect(screen.queryByRole("button", { name: /Voir plus/ })).not.toBeInTheDocument();
  });

  it("l'admin voit le bouton « + » et le raccourci Catégories", async () => {
    setup();
    await screen.findByText("Savon Lux 125 g");

    expect(screen.getByRole("link", { name: "Ajouter un produit" })).toHaveAttribute(
      "href",
      "/produits/nouveau",
    );
    expect(screen.getByRole("link", { name: /Catégories/ })).toHaveAttribute(
      "href",
      "/produits/categories",
    );
  });

  it("le vendeur consulte sans pouvoir ajouter", async () => {
    currentUser = vendeur;
    setup();
    await screen.findByText("Savon Lux 125 g");

    expect(
      screen.queryByRole("link", { name: "Ajouter un produit" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Catégories/ })).not.toBeInTheDocument();
  });
});
