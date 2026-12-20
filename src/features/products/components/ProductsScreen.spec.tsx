import "fake-indexeddb/auto";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import { syncCatalog } from "@/lib/offline/catalog-sync";
import { getDb } from "@/lib/offline/db";
import { resetCatalogIndex } from "@/lib/offline/local-catalog";
import type { SessionUser } from "@/lib/auth/session-user";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Product } from "../api/schemas";
import { ProductsScreen } from "./ProductsScreen";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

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
    prixMin: null,
    prixGros: null,
    prixMinGros: null,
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
  prixMin: null,
  prixGros: null,
  prixMinGros: null,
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
    <NuqsTestingAdapter hasMemory searchParams={options.searchParams ?? ""}>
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
    expect(savonRow).toHaveAttribute("href", "/produits/fiche?id=p1");
    expect(within(savonRow as HTMLElement).getByText(/Hygiène/)).toBeInTheDocument();
    expect(within(savonRow as HTMLElement).getByText("34 pièces")).toBeInTheDocument();
    expect(within(savonRow as HTMLElement).getByText("Normal")).toBeInTheDocument();

    const eauRow = screen.getByText("Eau 1,5 l").closest("a") as HTMLElement;
    expect(within(eauRow).getByText(/Sans catégorie/)).toBeInTheDocument();
    expect(within(eauRow).getByText("Stock faible")).toBeInTheDocument();
    expect(screen.getByText("2 produits")).toBeInTheDocument();
  });

  it("interroge l'API : produits actifs, les derniers ajoutés d'abord, 20 par page", async () => {
    const { calls } = setup();
    await screen.findByText("Savon Lux 125 g");

    const [first] = productCalls(calls);
    expect(Object.fromEntries(first?.searchParams ?? [])).toEqual({
      actif: "true",
      sortBy: "createdAt",
      sortOrder: "desc",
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
    await waitFor(
      () =>
        expect(
          productCalls(calls).some((url) => url.searchParams.get("search") === "sa"),
        ).toBe(true),
      { timeout: 5_000 },
    );
  }, 20_000);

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

/** L'heure de chaque touche est pilotée à la main : un lecteur tape en quelques millisecondes. */
function scanWithReader(code: string, gap = 10): void {
  let clock = 0;
  const press = (key: string): void => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    Object.defineProperty(event, "timeStamp", { value: clock });
    document.body.dispatchEvent(event);
    clock += gap;
  };
  for (const key of code) press(key);
  press("Enter");
}

const catalogItem = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `p${n}`,
  nom: `Produit ${n}`,
  unitId: "u-piece",
  categoryId: null,
  supplierId: null,
  prixVente: 1000 * n,
  seuilAlerte: 5,
  codeBarres: `60000000000${n}0`,
  stock: n === 2 ? 0 : 20,
  conditionnements:
    n === 1
      ? [
          {
            id: "k1",
            nom: "Carton",
            quantiteBase: 24,
            prixVente: 58000,
            prixMin: null,
            prixGros: null,
            prixMinGros: null,
            codeBarres: "6009999999990",
          },
        ]
      : [],
  ...extra,
});

/** Copie le catalogue sur l'appareil, puis coupe le réseau : plus aucune réponse du serveur. */
async function goOffline(): Promise<void> {
  stubApi({
    "GET /api/units": [
      { id: "u-piece", code: "PIECE", nom: "pièce", decimale: false, actif: true },
    ],
    "GET /api/categories": [],
    "GET /api/products/catalog": pageOf(
      [catalogItem(1), catalogItem(2), catalogItem(3)],
      {
        page: 1,
        total: 3,
      },
    ),
  });
  await syncCatalog(getDb(), () => new Date("2026-12-01T10:00:00.000Z"));
  stubApi({});
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
}

async function clearDevice(): Promise<void> {
  const db = getDb();
  await Promise.all(
    [db.products, db.packagings, db.stock, db.units, db.categories, db.meta].map(
      (table) => table.clear(),
    ),
  );
  resetCatalogIndex();
}

describe("ProductsScreen — scan et copie de l'appareil", () => {
  beforeEach(async () => {
    currentUser = admin;
    push.mockReset();
    await clearDevice();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function render() {
    renderWithProviders(
      <NuqsTestingAdapter>
        <ProductsScreen />
      </NuqsTestingAdapter>,
    );
  }

  it("le bouton « Scanner » ouvre la feuille avec la caméra et la saisie du code", async () => {
    stubApi({
      "GET /api/products": pageOf([savon], { page: 1, total: 1 }),
      "GET /api/categories": categories,
    });
    render();
    await screen.findByText("Savon Lux 125 g");

    await userEvent.click(screen.getByRole("button", { name: "Scanner" }));

    const sheet = await screen.findByRole("dialog", { name: "Scanner un article" });
    expect(within(sheet).getByLabelText("Ou saisissez le code")).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Chercher" })).toBeDisabled();
  });

  it("tous les profils peuvent scanner : le vendeur aussi", async () => {
    currentUser = vendeur;
    stubApi({ "GET /api/products": pageOf([savon], { page: 1, total: 1 }) });
    render();
    await screen.findByText("Savon Lux 125 g");

    expect(screen.getByRole("button", { name: "Scanner" })).toBeInTheDocument();
  });

  it("hors ligne, un code saisi ouvre la fiche du produit, grâce à la copie de l'appareil", async () => {
    await goOffline();
    render();
    await screen.findByText("Produit 1");

    await userEvent.click(screen.getByRole("button", { name: "Scanner" }));
    await userEvent.type(
      await screen.findByLabelText("Ou saisissez le code"),
      "6000000000010",
    );
    await userEvent.click(screen.getByRole("button", { name: "Chercher" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/produits/fiche?id=p1"));
  });

  it("hors ligne, le code d'un CARTON ouvre la fiche de son produit", async () => {
    await goOffline();
    render();
    await screen.findByText("Produit 1");

    scanWithReader("6009999999990");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/produits/fiche?id=p1"));
  });

  it("dans la feuille, un code inconnu montre « Produit introuvable » avec Chercher par nom et Créer", async () => {
    await goOffline();
    render();
    await screen.findByText("Produit 1");
    await userEvent.click(screen.getByRole("button", { name: "Scanner" }));
    const sheet = await screen.findByRole("dialog", { name: "Scanner un article" });

    await userEvent.type(
      within(sheet).getByLabelText("Ou saisissez le code"),
      "9999999999999",
    );
    await userEvent.click(within(sheet).getByRole("button", { name: "Chercher" }));

    expect(await within(sheet).findByText("Produit introuvable")).toBeInTheDocument();
    expect(
      within(sheet).getByRole("button", { name: "Chercher par nom" }),
    ).toBeInTheDocument();
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Créer le produit" }),
    );
    expect(push).toHaveBeenCalledWith("/produits/nouveau?codeBarres=9999999999999");
  });

  it("un scan au lecteur ne déclenche rien quand l'utilisateur tape lentement", async () => {
    await goOffline();
    render();
    await screen.findByText("Produit 1");

    scanWithReader("6009999999990", 200);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(push).not.toHaveBeenCalled();
  });

  it("hors ligne, un code inconnu est annoncé clairement, sans fiche ouverte", async () => {
    await goOffline();
    render();
    await screen.findByText("Produit 1");

    scanWithReader("9999999999999");

    expect(
      await screen.findByText(/Aucun produit avec le code 9999999999999 dans la copie/),
    ).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("en ligne, un code absent de la copie est cherché sur le serveur", async () => {
    stubApi({
      "GET /api/products": pageOf([savon], { page: 1, total: 1 }),
      "GET /api/categories": categories,
      "GET /api/products/by-barcode/6001112223334": {
        produit: { id: "p-nouveau" },
        conditionnement: null,
      },
    });
    render();
    await screen.findByText("Savon Lux 125 g");

    scanWithReader("6001112223334");

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/produits/fiche?id=p-nouveau"),
    );
  });

  it("hors ligne, la liste vient de la copie de l'appareil, sans bandeau", async () => {
    await goOffline();
    render();

    expect(await screen.findByText("Produit 1")).toBeInTheDocument();
    expect(screen.getByText("Produit 3")).toBeInTheDocument();
    expect(screen.queryByText(/Pas de connexion/)).not.toBeInTheDocument();
    // Le stock vient de la copie : l'état aussi.
    expect(screen.getByText("Épuisé")).toBeInTheDocument();
  });

  it("hors ligne, la recherche se fait sur la copie", async () => {
    await goOffline();
    render();
    await screen.findByText("Produit 1");

    await userEvent.type(
      screen.getByRole("searchbox", { name: "Nom ou code-barres" }),
      "Produit 3",
    );

    // Le temps du rechargement, un squelette remplace la liste : on attend le résultat final.
    await waitFor(() => {
      expect(screen.queryByText("Produit 1")).not.toBeInTheDocument();
      expect(screen.getByText("Produit 3")).toBeInTheDocument();
    });
  });

  it("sans réseau et sans copie : l'avis explique quoi faire, et aucune fausse liste", async () => {
    stubApi({});
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render();

    expect(
      await screen.findByText(/aucune copie du catalogue sur cet appareil/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Produit 1")).not.toBeInTheDocument();
  });
});
