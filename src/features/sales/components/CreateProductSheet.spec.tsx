import "fake-indexeddb/auto";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { buildCatalogIndex } from "@/lib/offline/catalog-index";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { CreateProductSheet } from "./CreateProductSheet";
import { ProductPicker } from "./ProductPicker";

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
  permissions: ["products.read", "sales.create", "products.quick-create"],
};
const units = [
  { id: "u1", nom: "Pièce", decimale: false, actif: true },
  { id: "u2", nom: "Kilo", decimale: true, actif: true },
];
const result = {
  productId: "p1",
  nom: "Biscuit",
  unite: "pièce",
  stock: 4,
  mouvementId: "m1",
  achatId: null,
  coutConnu: false,
  aCompleter: true,
};

describe("CreateProductSheet", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("un vendeur crée le produit sans aucun prix, avec le code scanné", async () => {
    currentUser = vendeur;
    const api = stubApi({ "POST /api/quick-add/products": result });
    const onCreated = vi.fn();
    renderWithProviders(
      <CreateProductSheet
        seed={{ nom: "", codeBarres: "6001234" }}
        units={units}
        onClose={vi.fn()}
        onCreated={onCreated}
      />,
    );

    expect(screen.queryByLabelText(/Prix de vente/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Nom du produit/), "Biscuit");
    await userEvent.type(screen.getByLabelText(/Combien il en reste/), "4");
    await userEvent.click(
      screen.getByRole("button", { name: "Ajouter et mettre au panier" }),
    );

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith("p1"));
    const body = api.calls.find((call) => call.method === "POST")?.body as Record<
      string,
      unknown
    >;
    expect(body).toMatchObject({
      nom: "Biscuit",
      unitId: "u1",
      quantite: 4,
      codeBarres: "6001234",
    });
    expect(body).not.toHaveProperty("prixVente");
  });

  it("le patron peut donner un prix", () => {
    currentUser = admin;
    stubApi({});
    renderWithProviders(
      <CreateProductSheet
        seed={{ nom: "Thé", codeBarres: "" }}
        units={units}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );
    expect(screen.getByLabelText(/Prix de vente/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Nom du produit/)).toHaveValue("Thé");
  });
});

describe("ProductPicker : produit manquant", () => {
  const empty = buildCatalogIndex({
    products: [],
    packagings: [],
    stock: new Map(),
    units: [],
    categories: [],
  });

  it("propose de créer le produit cherché quand rien n'est trouvé", async () => {
    const onCreate = vi.fn();
    renderWithProviders(
      <ProductPicker
        index={empty}
        search="Thé vert"
        onSearchChange={vi.fn()}
        onChoose={vi.fn()}
        onCreate={onCreate}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Créer « Thé vert »" }));
    expect(onCreate).toHaveBeenCalledWith({ nom: "Thé vert", codeBarres: "" });
  });

  it("ne propose rien à qui ne peut pas créer", () => {
    renderWithProviders(
      <ProductPicker
        index={empty}
        search="Thé vert"
        onSearchChange={vi.fn()}
        onChoose={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: /Créer/ })).not.toBeInTheDocument();
  });
});
