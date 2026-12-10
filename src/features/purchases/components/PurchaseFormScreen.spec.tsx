import { screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { parsePrefill, PurchaseFormScreen } from "./PurchaseFormScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const savon = {
  id: "p1",
  nom: "Savon Lux",
  unite: { id: "u", nom: "pièce", decimale: false },
  stock: 3,
  coutRevient: 2000,
};
const riz = {
  id: "p2",
  nom: "Riz en vrac",
  unite: { id: "u2", nom: "kg", decimale: true },
  stock: 0,
  prixAchat: 500,
};

describe("parsePrefill", () => {
  it("produit~conditionnement~quantité", () => {
    expect(parsePrefill("p1~k1~2")).toEqual({
      productId: "p1",
      packagingId: "k1",
      nb: "2",
    });
  });

  it("un conditionnement vide : l'unité de base", () => {
    expect(parsePrefill("p2~~20")).toEqual({
      productId: "p2",
      packagingId: null,
      nb: "20",
    });
  });

  it("une ligne incomplète est ignorée", () => {
    expect(parsePrefill("")).toBeNull();
    expect(parsePrefill("p1")).toBeNull();
    expect(parsePrefill("p1~k1~")).toBeNull();
    expect(parsePrefill("~k1~2")).toBeNull();
  });
});

describe("PurchaseFormScreen — préremplissage depuis « À commander »", () => {
  afterEach(() => vi.unstubAllGlobals());

  function setup(searchParams: string) {
    stubApi({
      "GET /api/suppliers": pageOf([{ id: "s1", nom: "Grossiste Diallo", actif: true }], {
        page: 1,
        total: 1,
      }),
      "GET /api/products/p1": savon,
      "GET /api/products/p1/packagings": [{ id: "k1", nom: "Carton", quantiteBase: 24 }],
      "GET /api/products/p2": riz,
      "GET /api/products/p2/packagings": [],
    });
    renderWithProviders(
      <NuqsTestingAdapter searchParams={searchParams}>
        <PurchaseFormScreen />
      </NuqsTestingAdapter>,
    );
  }

  it("prérempli : produits, conditionnement, quantité proposée et prix suggéré au coût de revient", async () => {
    setup("?fournisseur=s1&l=p1~k1~2,p2~~20");

    expect(await screen.findByRole("heading", { name: "Savon Lux" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Riz en vrac" })).toBeInTheDocument();
    const [cartonSelect, riceSelect] = screen.getAllByLabelText(
      "Acheté par",
    ) as HTMLSelectElement[];
    expect(cartonSelect?.value).toBe("k1");
    expect(riceSelect?.value).toBe("");
    const quantities = screen.getAllByLabelText(/Combien de /) as HTMLInputElement[];
    expect(quantities.map((q) => q.value)).toEqual(["2", "20"]);
    // 2 000 le carton de 24 → 48 000 ; riz : prix d'achat 500 à l'unité.
    expect(screen.getByLabelText("Prix payé pour 1 carton (GNF)")).toHaveValue("48000");
    expect(screen.getByLabelText("Prix payé pour 1 kg (GNF)")).toHaveValue("500");
  });

  it("le fournisseur du groupe est déjà choisi", async () => {
    setup("?fournisseur=s1&l=p1~k1~2");

    await screen.findByRole("heading", { name: "Savon Lux" });
    expect(screen.queryByLabelText("Ou écrivez un nom")).not.toBeInTheDocument();
  });

  it("sans paramètre : un formulaire vide, sans chargement", async () => {
    setup("");

    expect(
      await screen.findByRole("button", { name: "Ajouter un produit" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Savon Lux" })).not.toBeInTheDocument();
  });
});
