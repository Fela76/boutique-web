import "fake-indexeddb/auto";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { QuickAddScreen } from "./QuickAddScreen";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: push }) }));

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
  permissions: [
    "products.read",
    "sales.create",
    "products.quick-create",
    "stock.quick-add",
  ],
};

const units = [
  { id: "u1", code: "PIECE", nom: "Pièce", decimale: false, actif: true },
  { id: "u2", code: "KG", nom: "Kilo", decimale: true, actif: true },
];
const result = {
  productId: "p1",
  nom: "Lait",
  unite: "pièce",
  stock: 12,
  mouvementId: "m1",
  achatId: null,
  coutConnu: false,
  aCompleter: true,
};

function setup(user: SessionUser, extra: Record<string, unknown> = {}) {
  currentUser = user;
  const api = stubApi({
    "GET /api/units": units,
    "GET /api/categories": [],
    "POST /api/quick-add/products": result,
    ...extra,
  });
  renderWithProviders(<QuickAddScreen />);
  return api;
}

const add = () => screen.getByRole("button", { name: "Ajouter" });

describe("QuickAddScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("le vendeur ne voit aucun champ de prix", async () => {
    setup(vendeur);
    await screen.findByRole("radio", { name: "Pièce" });
    expect(screen.queryByLabelText(/Prix de vente/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Prix d'achat/)).not.toBeInTheDocument();
  });

  it("le patron voit le prix de vente", async () => {
    setup(admin);
    expect(await screen.findByLabelText(/Prix de vente/)).toBeInTheDocument();
  });

  it("demande le nom et la quantité avant d'envoyer", async () => {
    const api = setup(vendeur);
    await screen.findByRole("radio", { name: "Pièce" });
    await userEvent.click(add());
    expect(screen.getByText("Écrivez le nom du produit.")).toBeInTheDocument();
    expect(api.calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("envoie nom, quantité et unité (Pièce préchoisie) sans aucun prix pour un vendeur", async () => {
    const api = setup(vendeur);
    await screen.findByRole("radio", { name: "Pièce" });
    await userEvent.type(screen.getByLabelText(/Nom du produit/), "Lait");
    await userEvent.type(screen.getByLabelText(/Combien j'en ai/), "12");
    await userEvent.click(add());

    await screen.findByText("« Lait » est ajouté");
    const body = api.calls.find((call) => call.method === "POST")?.body as Record<
      string,
      unknown
    >;
    expect(body).toMatchObject({ nom: "Lait", unitId: "u1", quantite: 12 });
    expect(body).not.toHaveProperty("prixVente");
    expect(body).not.toHaveProperty("prixAchat");
    expect(screen.getByRole("link", { name: "Vendre maintenant" })).toHaveAttribute(
      "href",
      "/vente?ajouter=p1",
    );
  });

  it("propose d'ajouter du stock quand le nom existe déjà", async () => {
    setup(admin, {
      "POST /api/quick-add/products": apiError(
        409,
        "PRODUCT_NAME_EXISTS",
        "Existe déjà",
        {
          productId: "p9",
          nom: "Lait",
        },
      ),
    });
    await screen.findByRole("radio", { name: "Pièce" });
    await userEvent.type(screen.getByLabelText(/Nom du produit/), "Lait");
    await userEvent.type(screen.getByLabelText(/Combien j'en ai/), "3");
    await userEvent.click(add());

    await userEvent.click(
      await screen.findByRole("button", { name: "Ajouter du stock à ce produit" }),
    );
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/produits/fiche?id=p9&ajouterStock=1"),
    );
  });
});
