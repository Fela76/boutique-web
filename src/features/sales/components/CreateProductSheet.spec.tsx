import "fake-indexeddb/auto";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { buildCatalogIndex } from "@/lib/offline/catalog-index";
import { getDb } from "@/lib/offline/db";
import { SHOP_SETTINGS } from "@/lib/offline/shop-settings-key";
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

describe("CreateProductSheet : suggestions de noms", () => {
  afterEach(() => vi.unstubAllGlobals());

  async function open(profil: "GENERAL" | "ELECTRONIQUE", active = true) {
    const db = getDb();
    await Promise.all(db.tables.map((table) => table.clear()));
    await db.meta.put({
      key: SHOP_SETTINGS,
      value: JSON.stringify({ nom: "Boutik", plafondRemisePct: 0, profil }),
    });
    await db.categories.put({ id: "c1", nom: "Accessoires téléphone", actif: active });
    currentUser = vendeur;
    const api = stubApi({ "POST /api/quick-add/products": result });
    const onCreated = vi.fn();
    renderWithProviders(
      <CreateProductSheet
        seed={{ nom: "", codeBarres: "" }}
        units={units}
        onClose={vi.fn()}
        onCreated={onCreated}
      />,
    );
    return { api, onCreated };
  }
  const body = (api: ReturnType<typeof stubApi>) =>
    api.calls.find((call) => call.method === "POST")?.body as Record<string, unknown>;

  it("touche une suggestion : nom et catégorie remplis, catégorie envoyée", async () => {
    const { api, onCreated } = await open("ELECTRONIQUE");
    await userEvent.type(screen.getByLabelText(/Nom du produit/), "chargeur sams");
    await userEvent.click(
      await screen.findByRole("option", { name: /Chargeur Samsung 25 W/ }),
    );
    expect(
      await screen.findByText("Catégorie : Accessoires téléphone"),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Combien il en reste/), "2");
    await userEvent.click(
      screen.getByRole("button", { name: "Ajouter et mettre au panier" }),
    );
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(body(api)).toMatchObject({ nom: "Chargeur Samsung 25 W", categoryId: "c1" });
  });

  it("catégorie désactivée : la suggestion remplit le nom seulement", async () => {
    const { api, onCreated } = await open("ELECTRONIQUE", false);
    await userEvent.type(screen.getByLabelText(/Nom du produit/), "chargeur sams");
    await userEvent.click(
      await screen.findByRole("option", { name: /Chargeur Samsung 25 W/ }),
    );
    expect(screen.queryByText(/^Catégorie :/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Combien il en reste/), "2");
    await userEvent.click(
      screen.getByRole("button", { name: "Ajouter et mettre au panier" }),
    );
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(body(api)).not.toHaveProperty("categoryId");
  });

  it("boutique générale : aucune suggestion", async () => {
    await open("GENERAL");
    await userEvent.type(screen.getByLabelText(/Nom du produit/), "chargeur sams");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});
