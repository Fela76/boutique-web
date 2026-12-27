import "fake-indexeddb/auto";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { getDb } from "@/lib/offline/db";
import { SHOP_SETTINGS } from "@/lib/offline/shop-settings-key";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { ProductForm } from "./ProductForm";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
const admin: SessionUser = {
  id: "u1",
  nom: "Fatou",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: admin }),
}));

const units = [
  { id: "u-piece", code: "PIECE", nom: "pièce", decimale: false, actif: true },
];
const accessoires = { id: "c1", nom: "Accessoires téléphone", actif: true, produits: 0 };
const created = {
  id: "p-new",
  nom: "Chargeur Samsung 25 W",
  unite: units[0],
  categorie: accessoires,
  fournisseurId: null,
  prixVente: null,
  prixMin: null,
  prixMinGros: null,
  seuilAlerte: 0,
  datePeremption: null,
  codeBarres: null,
  codeInterne: false,
  actif: true,
  stock: 0,
  etatStock: "EPUISE",
  createdAt: "2026-01-01T00:00:00.000Z",
};

async function setup(profil: "GENERAL" | "ELECTRONIQUE") {
  const db = getDb();
  await Promise.all(db.tables.map((table) => table.clear()));
  await db.meta.put({
    key: SHOP_SETTINGS,
    value: JSON.stringify({ nom: "Boutik", plafondRemisePct: 0, profil }),
  });
  const api = stubApi({
    "GET /api/units": units,
    "GET /api/categories": [accessoires],
    "GET /api/suppliers": pageOf([], { page: 1, total: 0, limit: 100 }),
    "POST /api/products": created,
    "PUT /api/products/p-new/packagings": [],
  });
  renderWithProviders(<ProductForm />);
  await screen.findByLabelText("Nom du produit *");
  return api;
}

describe("Nouveau produit : suggestions de noms (boutique électronique)", () => {
  beforeEach(() => replace.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("« char » → « Chargeur Samsung 25 W » remplit le nom ET la catégorie, puis enregistre", async () => {
    const api = await setup("ELECTRONIQUE");
    await userEvent.type(screen.getByLabelText("Nom du produit *"), "char");
    await userEvent.click(
      await screen.findByRole("option", { name: /Chargeur Samsung 25 W/ }),
    );

    expect(screen.getByLabelText("Nom du produit *")).toHaveValue(
      "Chargeur Samsung 25 W",
    );
    expect(await screen.findByText("Accessoires téléphone")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Vendu par/ }));
    const sheet = await screen.findByRole("dialog", { name: "Vendu par" });
    await userEvent.click(await within(sheet).findByRole("button", { name: "pièce" }));
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalled());
    const post = api.calls.find((call) => call.method === "POST");
    expect(post?.body).toMatchObject({
      nom: "Chargeur Samsung 25 W",
      categoryId: "c1",
    });
  });

  it("boutique générale : aucune suggestion, le champ reste ordinaire", async () => {
    await setup("GENERAL");
    await userEvent.type(screen.getByLabelText("Nom du produit *"), "char");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Nom du produit *")).toHaveValue("char");
  });
});
