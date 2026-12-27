import "fake-indexeddb/auto";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { getDb } from "@/lib/offline/db";
import { SHOP_SETTINGS } from "@/lib/offline/shop-settings-key";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { QuickAddScreen } from "./QuickAddScreen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: admin }),
}));

const units = [
  { id: "u1", code: "PIECE", nom: "pièce", decimale: false, actif: true, ordre: 1 },
  { id: "u2", code: "PAIRE", nom: "paire", decimale: false, actif: true, ordre: 2 },
  { id: "u3", code: "LOT", nom: "lot", decimale: false, actif: true, ordre: 3 },
  { id: "u4", code: "BOITE", nom: "boîte", decimale: false, actif: true, ordre: 4 },
  { id: "u5", code: "CARTON", nom: "carton", decimale: false, actif: true, ordre: 5 },
];
const result = {
  productId: "p1",
  nom: "Chargeur Samsung 25 W",
  unite: "pièce",
  stock: 3,
  mouvementId: "m1",
  achatId: null,
  coutConnu: false,
  aCompleter: true,
};
const accessoires = { id: "c1", nom: "Accessoires téléphone", actif: true, produits: 0 };

async function setProfile(profil: "GENERAL" | "ELECTRONIQUE"): Promise<void> {
  const db = getDb();
  await Promise.all(db.tables.map((table) => table.clear()));
  await db.meta.put({
    key: SHOP_SETTINGS,
    value: JSON.stringify({ nom: "Boutik", plafondRemisePct: 0, profil }),
  });
}

async function setup(
  profil: "GENERAL" | "ELECTRONIQUE",
  categories: unknown[] = [accessoires],
) {
  await setProfile(profil);
  const api = stubApi({
    "GET /api/units": units,
    "GET /api/categories": categories,
    "POST /api/quick-add/products": result,
  });
  renderWithProviders(<QuickAddScreen />);
  await screen.findByRole("radio", { name: "pièce" });
  return api;
}

const postedBody = (api: ReturnType<typeof stubApi>) =>
  api.calls.find((call) => call.method === "POST")?.body as Record<string, unknown>;

describe("Ajout rapide : suggestions de noms (boutique électronique)", () => {
  beforeEach(() => undefined);
  afterEach(() => vi.unstubAllGlobals());

  it("« char » → « Chargeur Samsung 25 W » remplit le nom ET la catégorie, puis ajoute", async () => {
    const api = await setup("ELECTRONIQUE");
    await userEvent.type(screen.getByLabelText(/Nom du produit/), "char");
    await userEvent.click(
      await screen.findByRole("option", { name: /Chargeur Samsung 25 W/ }),
    );

    expect(screen.getByLabelText(/Nom du produit/)).toHaveValue("Chargeur Samsung 25 W");
    expect(screen.getByText("Catégorie : Accessoires téléphone")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/Combien j'en ai/), "3");
    await userEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    await screen.findByText(/est ajouté|ajouté/);
    expect(postedBody(api)).toMatchObject({
      nom: "Chargeur Samsung 25 W",
      categoryId: "c1",
      unitId: "u1",
      quantite: 3,
    });
  });

  it("catégorie désactivée ou absente : elle reste vide, sans erreur", async () => {
    const api = await setup("ELECTRONIQUE", [{ ...accessoires, actif: false }]);
    await userEvent.type(screen.getByLabelText(/Nom du produit/), "chargeur sams");
    await userEvent.click(
      await screen.findByRole("option", { name: /Chargeur Samsung 25 W/ }),
    );

    expect(screen.getByLabelText(/Nom du produit/)).toHaveValue("Chargeur Samsung 25 W");
    expect(screen.queryByText(/^Catégorie :/)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/Combien j'en ai/), "3");
    await userEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    await screen.findByText(/ajouté/);
    expect(postedBody(api)).not.toHaveProperty("categoryId");
  });

  it("les puces « Vendu par » suivent l'ordre du profil, « pièce » préchoisie", async () => {
    await setup("ELECTRONIQUE");
    const labels = screen
      .getAllByRole("radio")
      .map((radio) => radio.getAttribute("aria-label") ?? radio.textContent);
    expect(labels.slice(0, 4)).toEqual(["pièce", "paire", "lot", "boîte"]);
    expect(screen.getByRole("radio", { name: "pièce" })).toBeChecked();
  });

  it("boutique générale : aucune suggestion, l'écran se comporte comme avant", async () => {
    await setup("GENERAL");
    await userEvent.type(screen.getByLabelText(/Nom du produit/), "chargeur sams");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Nom du produit/)).toHaveValue("chargeur sams");
  });
});
