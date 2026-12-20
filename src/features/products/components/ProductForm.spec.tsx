import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { apiError, pageOf, stubApi, type Call } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Packaging, Product } from "../api/schemas";
import { ProductForm } from "./ProductForm";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: admin }),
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

const units = [
  { id: "u-piece", code: "PIECE", nom: "pièce", decimale: false, actif: true },
  { id: "u-kg", code: "KG", nom: "kg", decimale: true, actif: true },
];
const categories = [{ id: "c1", nom: "Hygiène", actif: true, produits: 2 }];
const suppliers = [
  { id: "s1", nom: "Grossiste Diallo", actif: true },
  { id: "s2", nom: "Ancien fournisseur", actif: false },
];

const created = {
  id: "p-new",
  nom: "Savon",
  unite: units[0],
  categorie: null,
  fournisseurId: null,
  prixVente: null,
  prixMin: 2500,
  prixGros: null,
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

const existing: Product = {
  ...(created as unknown as Product),
  id: "p1",
  nom: "Savon Lux 125 g",
  unite: { id: "u-piece", nom: "pièce", decimale: false },
  categorie: { id: "c1", nom: "Hygiène" },
  prixAchat: 1800,
  coutRevient: 2000,
  codeBarres: "6001234567890",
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

function baseApi(extra: Record<string, unknown> = {}) {
  return stubApi({
    "GET /api/units": units,
    "GET /api/categories": categories,
    "GET /api/suppliers": pageOf(suppliers, {
      page: 1,
      total: suppliers.length,
      limit: 100,
    }),
    "POST /api/products": created,
    "PATCH /api/products/p1": existing,
    "PUT /api/products/p-new/packagings": [],
    "PUT /api/products/p1/packagings": [carton],
    ...extra,
  });
}

const writes = (calls: Call[]) => calls.filter((call) => call.method !== "GET");

async function chooseUnit(name: string): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: /Vendu par/ }));
  const sheet = await screen.findByRole("dialog", { name: "Vendu par" });
  await userEvent.click(await within(sheet).findByRole("button", { name }));
}

async function fillRequired(): Promise<void> {
  await userEvent.type(screen.getByLabelText("Nom du produit *"), "Savon");
  await chooseUnit("pièce");
  await openOptions();
}

async function openOptions(): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: "Plus d'options" }));
}

describe("ProductForm — création", () => {
  beforeEach(() => replace.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("remplit le code-barres quand le scanner l'a déjà lu", async () => {
    baseApi();
    renderWithProviders(<ProductForm initialCode="6001234567890" />);
    expect(
      await screen.findByLabelText("Code-barres", { selector: "#codeBarres" }),
    ).toHaveValue("6001234567890");
  });

  it("crée un produit, puis ouvre sa fiche", async () => {
    const { calls } = baseApi();
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.type(screen.getByLabelText(/Prix d'achat d'1 /), "1 800");
    await userEvent.type(screen.getByLabelText(/M'avertir/), "5");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/produits/fiche?id=p-new"));
    expect(writes(calls)).toEqual([
      {
        method: "POST",
        url: "/api/products",
        body: {
          id: expect.any(String) as string,
          nom: "Savon",
          unitId: "u-piece",
          categoryId: null,
          supplierId: null,
          prixMin: null,
          prixVente: null,
          prixGros: null,
          prixMinGros: null,
          prixAchat: 1800,
          seuilAlerte: 5,
          datePeremption: null,
          codeBarres: null,
          imageUrl: null,
        },
      },
    ]);
  });

  it("enregistre aussi les conditionnements, avec le prix par pièce affiché", async () => {
    const { calls } = baseApi({
      "PUT /api/products/p-new/packagings": [{ ...carton, id: "k9" }],
    });
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.click(
      screen.getByRole("button", { name: "Ajouter un carton ou sac" }),
    );
    await userEvent.type(screen.getByLabelText("Nom (carton, sac, paquet…)"), "Carton");
    await userEvent.type(screen.getByLabelText(/Combien de pièces dans 1 /), "24");
    await userEvent.type(screen.getByLabelText("Minimum détail d'1 carton"), "58 000");
    expect(screen.getByText("soit 2 417 GNF / pièce au minimum")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/produits/fiche?id=p-new"));
    expect(writes(calls).map((call) => `${call.method} ${call.url}`)).toEqual([
      "POST /api/products",
      "PUT /api/products/p-new/packagings",
    ]);
    expect(calls.at(-1)?.body).toEqual({
      conditionnements: [
        {
          nouvelId: expect.any(String) as string,
          nom: "Carton",
          quantiteBase: 24,
          prixVente: null,
          prixMin: 58000,
          prixGros: null,
          prixMinGros: null,
          codeBarres: null,
        },
      ],
    });
  });

  it("sans conditionnement, n'appelle pas l'API des conditionnements", async () => {
    const { calls } = baseApi();
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(calls.some((call) => call.url.includes("/packagings"))).toBe(false);
  });

  it("signale les champs obligatoires et n'envoie rien", async () => {
    const { calls } = baseApi();
    renderWithProviders(<ProductForm />);
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Au moins 2 caractères.")).toBeInTheDocument();
    // Le prix minimum est facultatif : le prix se donne à la vente (RG-26).
    expect(
      screen.queryByText("Entrez un montant entier en GNF."),
    ).not.toBeInTheDocument();
    expect(writes(calls)).toHaveLength(0);
  });

  it("RG-21 : refuse un conditionnement de 1 unité", async () => {
    const { calls } = baseApi();
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.click(
      screen.getByRole("button", { name: "Ajouter un carton ou sac" }),
    );
    await userEvent.type(screen.getByLabelText("Nom (carton, sac, paquet…)"), "Carton");
    await userEvent.type(screen.getByLabelText(/Combien de pièces dans 1 /), "1");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(
      await screen.findByText("Un nombre entier supérieur à 1."),
    ).toBeInTheDocument();
    expect(writes(calls)).toHaveLength(0);
  });

  it("tarifs : enregistre le minimum et le prix conseillé, au détail comme en gros", async () => {
    const { calls } = baseApi();
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.type(screen.getByLabelText("Minimum détail d'1 pièce"), "1800");
    await userEvent.type(screen.getByLabelText("Minimum gros d'1 pièce"), "1 700");
    await userEvent.click(screen.getByRole("button", { name: "Prix conseillés" }));
    await userEvent.type(
      screen.getByLabelText("Prix conseillé détail d'1 pièce"),
      "2000",
    );
    await userEvent.type(screen.getByLabelText("Prix conseillé gros d'1 pièce"), "1900");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/produits/fiche?id=p-new"));
    expect(writes(calls)[0]?.body).toMatchObject({
      prixMin: 1800,
      prixMinGros: 1700,
      prixVente: 2000,
      prixGros: 1900,
    });
  });

  it("tarifs : un minimum au-dessus du prix conseillé du même tarif est refusé", async () => {
    const { calls } = baseApi();
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.type(screen.getByLabelText("Minimum gros d'1 pièce"), "2500");
    await userEvent.click(screen.getByRole("button", { name: "Prix conseillés" }));
    await userEvent.type(screen.getByLabelText("Prix conseillé gros d'1 pièce"), "2000");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(
      await screen.findByText("Le minimum ne peut pas dépasser le prix conseillé."),
    ).toBeInTheDocument();
    expect(writes(calls)).toHaveLength(0);
  });

  it("tarifs : prévient, sans bloquer, quand le gros est plus cher que le détail", async () => {
    baseApi();
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.type(screen.getByLabelText("Minimum détail d'1 pièce"), "1800");
    await userEvent.type(screen.getByLabelText("Minimum gros d'1 pièce"), "2100");

    expect(
      await screen.findByText(/Le prix gros est plus élevé que le prix détail/),
    ).toBeInTheDocument();
  });

  it("tarifs : un carton a ses propres prix détail et gros", async () => {
    const { calls } = baseApi({ "PUT /api/products/p-new/packagings": [carton] });
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.click(
      screen.getByRole("button", { name: "Ajouter un carton ou sac" }),
    );
    await userEvent.type(screen.getByLabelText("Nom (carton, sac, paquet…)"), "Carton");
    await userEvent.type(screen.getByLabelText(/Combien de pièces dans 1 /), "24");
    await userEvent.type(screen.getByLabelText("Minimum détail d'1 carton"), "58 000");
    await userEvent.type(screen.getByLabelText("Minimum gros d'1 carton"), "52 000");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/produits/fiche?id=p-new"));
    expect(calls.at(-1)?.body).toMatchObject({
      conditionnements: [
        { nom: "Carton", prixMin: 58000, prixMinGros: 52000, prixGros: null },
      ],
    });
  });

  it("avertit, sans bloquer, quand le prix minimum est sous le prix d'achat", async () => {
    baseApi();
    renderWithProviders(<ProductForm />);
    await openOptions();
    await userEvent.type(screen.getByLabelText(/Minimum détail d'1 /), "1000");
    await userEvent.type(screen.getByLabelText(/Prix d'achat d'1 /), "1800");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Le prix minimum est plus bas que le prix d'achat.",
    );
  });

  it("RG-17 : refuse un seuil décimal pour une unité entière, l'accepte pour le kg", async () => {
    const { calls } = baseApi();
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.type(screen.getByLabelText(/M'avertir/), "2,5");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(
      await screen.findByText("Cette unité se compte en entiers."),
    ).toBeInTheDocument();
    expect(writes(calls)).toHaveLength(0);

    await chooseUnit("kg");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(writes(calls)[0]?.body).toMatchObject({ unitId: "u-kg", seuilAlerte: 2.5 });
  });

  it("montre sur le champ code-barres le produit qui le porte déjà", async () => {
    baseApi({
      "POST /api/products": apiError(
        409,
        "BARCODE_ALREADY_USED",
        "Ce code-barres est déjà utilisé par « Eau 1,5 l ».",
        { productId: "p9" },
      ),
    });
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.type(screen.getByLabelText("Code-barres"), "6000000000001");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "déjà utilisé par « Eau 1,5 l »",
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it("crée une catégorie sans quitter le formulaire", async () => {
    const { calls } = baseApi({
      "POST /api/categories": { id: "c9", nom: "Boissons", actif: true, produits: 0 },
    });
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: /Catégorie/ }));
    const sheet = await screen.findByRole("dialog", { name: "Catégorie" });
    await userEvent.type(within(sheet).getByRole("searchbox"), "Boissons");
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Créer « Boissons »" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(
      calls.find((call) => call.url === "/api/categories" && call.method === "POST")
        ?.body,
    ).toEqual({
      id: expect.any(String) as string,
      nom: "Boissons",
    });
    expect(
      writes(calls).find((call) => call.url === "/api/products")?.body,
    ).toMatchObject({
      categoryId: "c9",
    });
  });

  it("la création ne demande ni fournisseur ni péremption : les achats s'en chargent", async () => {
    baseApi();
    renderWithProviders(<ProductForm />);
    await openOptions();

    expect(
      screen.queryByRole("button", { name: /Fournisseur habituel/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Date de péremption")).not.toBeInTheDocument();
  });

  it("le prix d'achat donné pour 1 carton est ramené à la pièce", async () => {
    const { calls } = baseApi({
      "PUT /api/products/p-new/packagings": [{ ...carton, id: "k9" }],
    });
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.click(
      screen.getByRole("button", { name: "Ajouter un carton ou sac" }),
    );
    await userEvent.type(screen.getByLabelText("Nom (carton, sac, paquet…)"), "Carton");
    await userEvent.type(screen.getByLabelText(/Combien de pièces dans 1 /), "24");
    await userEvent.click(screen.getByRole("radio", { name: "1 carton" }));
    await userEvent.type(screen.getByLabelText("Prix d'achat d'1 carton"), "48 000");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(writes(calls)[0]?.body).toMatchObject({ prixAchat: 2000 });
  });

  it("si les conditionnements échouent, le produit existe : on passe en modification", async () => {
    baseApi({
      "PUT /api/products/p-new/packagings": apiError(
        409,
        "NAME_ALREADY_USED",
        "Deux conditionnements portent le nom « Carton ».",
      ),
    });
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.click(
      screen.getByRole("button", { name: "Ajouter un carton ou sac" }),
    );
    await userEvent.type(screen.getByLabelText("Nom (carton, sac, paquet…)"), "Carton");
    await userEvent.type(screen.getByLabelText(/Combien de pièces dans 1 /), "24");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        "/produits/fiche/modifier?id=p-new&conditionnements=erreur",
      ),
    );
  });

  it("génère un code interne à l'enregistrement quand on le demande", async () => {
    const { calls } = baseApi({
      "POST /api/products/p-new/internal-code": {
        ...created,
        codeBarres: "2000000000015",
        codeInterne: true,
      },
    });
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.click(
      screen.getByRole("checkbox", {
        name: "Générer un code",
      }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/produits/fiche?id=p-new"));
    expect(writes(calls).map((call) => `${call.method} ${call.url}`)).toEqual([
      "POST /api/products",
      "POST /api/products/p-new/internal-code",
    ]);
  });

  it("ne génère rien sans la case cochée", async () => {
    const { calls } = baseApi();
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(calls.some((call) => call.url.includes("internal-code"))).toBe(false);
  });

  it("la case est inactive dès qu'un code-barres est saisi : un code existant n'est jamais remplacé", async () => {
    baseApi();
    renderWithProviders(<ProductForm />);
    const checkbox = screen.getByRole("checkbox", {
      name: "Générer un code",
    });
    expect(checkbox).toBeEnabled();

    await userEvent.type(screen.getByLabelText("Code-barres"), "6001234567890");

    expect(checkbox).toBeDisabled();
    expect(checkbox).not.toBeChecked();
  });

  it("si le code interne échoue, le produit existe : on passe en modification avec un avertissement", async () => {
    baseApi({
      "POST /api/products/p-new/internal-code": apiError(
        409,
        "CONFLICT",
        "Ce produit a déjà un code-barres.",
      ),
    });
    renderWithProviders(<ProductForm />);
    await fillRequired();
    await userEvent.click(
      screen.getByRole("checkbox", {
        name: "Générer un code",
      }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        "/produits/fiche/modifier?id=p-new&codeInterne=erreur",
      ),
    );
  });
});

describe("ProductForm — code interne en modification", () => {
  beforeEach(() => replace.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("génère le code pour un produit qui n'en a pas, et le montre dans le champ", async () => {
    const { calls } = baseApi({
      "POST /api/products/p1/internal-code": {
        ...existing,
        codeBarres: "2000000000015",
        codeInterne: true,
      },
    });
    renderWithProviders(
      <ProductForm product={{ ...existing, codeBarres: null }} packagings={[]} />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Générer un code interne" }),
    );

    await waitFor(() =>
      expect(
        screen.getByLabelText("Code-barres", { selector: "#codeBarres" }),
      ).toHaveValue("2000000000015"),
    );
    expect(writes(calls)).toEqual([
      { method: "POST", url: "/api/products/p1/internal-code", body: {} },
    ]);
    expect(
      screen.queryByRole("button", { name: "Générer un code interne" }),
    ).not.toBeInTheDocument();
  });

  it("ne propose pas de générer un code quand le produit en a déjà un", () => {
    baseApi();
    renderWithProviders(<ProductForm product={existing} packagings={[]} />);

    expect(
      screen.queryByRole("button", { name: "Générer un code interne" }),
    ).not.toBeInTheDocument();
  });
});

describe("ProductForm — modification", () => {
  beforeEach(() => replace.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("choisit un fournisseur actif, sans proposer les désactivés", async () => {
    const { calls } = baseApi({ "PATCH /api/products/p1": existing });
    renderWithProviders(<ProductForm product={existing} packagings={[]} />);

    await userEvent.click(screen.getByRole("button", { name: /Fournisseur habituel/ }));
    const sheet = await screen.findByRole("dialog", { name: "Fournisseur habituel" });
    expect(
      within(sheet).queryByRole("button", { name: "Ancien fournisseur" }),
    ).not.toBeInTheDocument();
    await userEvent.click(
      await within(sheet).findByRole("button", { name: "Grossiste Diallo" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(writes(calls)[0]?.body).toMatchObject({ supplierId: "s1" });
  });

  it("reprend le produit et ses conditionnements, l'unité est figée", () => {
    baseApi();
    renderWithProviders(<ProductForm product={existing} packagings={[carton]} />);

    expect(screen.getByLabelText("Nom du produit *")).toHaveValue("Savon Lux 125 g");
    expect(screen.getByLabelText("Minimum détail d'1 pièce")).toHaveValue("2500");
    expect(screen.queryByLabelText(/Prix de vente/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Prix d'achat d'1 /)).toHaveValue("1800");
    expect(screen.getByLabelText("Code-barres", { selector: "#codeBarres" })).toHaveValue(
      "6001234567890",
    );
    expect(screen.getByDisplayValue("Carton")).toBeInTheDocument();
    expect(screen.getByText("soit 2 417 GNF / pièce au minimum")).toBeInTheDocument();
    expect(screen.getByText(/L'unité ne peut plus changer/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Vendu par/ })).not.toBeInTheDocument();
  });

  it("enregistre les changements sans renvoyer l'unité, puis la liste des conditionnements", async () => {
    const { calls } = baseApi();
    renderWithProviders(<ProductForm product={existing} packagings={[carton]} />);
    const price = screen.getByLabelText("Minimum détail d'1 pièce");
    await userEvent.clear(price);
    await userEvent.type(price, "2700");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/produits/fiche?id=p1"));
    const [patch, put] = writes(calls);
    expect(patch).toMatchObject({ method: "PATCH", url: "/api/products/p1" });
    expect(patch?.body).toMatchObject({
      prixMin: 2700,
      prixGros: null,
      prixMinGros: null,
      prixAchat: 1800,
    });
    expect(patch?.body).not.toHaveProperty("unitId");
    expect(put).toMatchObject({
      method: "PUT",
      url: "/api/products/p1/packagings",
      body: {
        conditionnements: [
          {
            id: "k1",
            nom: "Carton",
            quantiteBase: 24,
            prixVente: null,
            prixMin: 58000,
            prixGros: null,
            prixMinGros: null,
            codeBarres: null,
          },
        ],
      },
    });
  });

  it("désactive un produit sans le supprimer", async () => {
    const { calls } = baseApi();
    renderWithProviders(<ProductForm product={existing} packagings={[]} />);
    await userEvent.click(screen.getByRole("button", { name: "Désactiver ce produit" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/produits/fiche?id=p1"));
    expect(writes(calls)).toEqual([
      { method: "PATCH", url: "/api/products/p1", body: { actif: false } },
    ]);
  });

  it("propose de réactiver un produit désactivé", async () => {
    const { calls } = baseApi();
    renderWithProviders(
      <ProductForm product={{ ...existing, actif: false }} packagings={[]} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Réactiver ce produit" }));

    await waitFor(() => expect(writes(calls)[0]?.body).toEqual({ actif: true }));
  });

  it("retirer un conditionnement l'enlève de la liste envoyée", async () => {
    const { calls } = baseApi({ "PUT /api/products/p1/packagings": [] });
    renderWithProviders(<ProductForm product={existing} packagings={[carton]} />);
    await userEvent.click(screen.getByRole("button", { name: "Retirer Carton" }));
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(calls.at(-1)?.body).toEqual({ conditionnements: [] });
  });
});
