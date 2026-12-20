import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Packaging, Product } from "../api/schemas";
import { ProductCodeActions } from "./ProductCodeActions";

const product: Product = {
  id: "p1",
  nom: "Eau minérale 1,5 l",
  unite: { id: "u", nom: "pièce", decimale: false },
  categorie: null,
  fournisseurId: null,
  prixVente: 4000,
  prixMin: null,
  prixGros: null,
  prixMinGros: null,
  seuilAlerte: 0,
  datePeremption: null,
  codeBarres: "2000000000015",
  codeInterne: true,
  actif: true,
  stock: 0,
  etatStock: "EPUISE",
  createdAt: "2026-01-01T00:00:00.000Z",
};
const carton: Packaging = {
  id: "k1",
  nom: "Carton",
  quantiteBase: 6,
  prixVente: 22000,
  prixMin: null,
  prixGros: null,
  prixMinGros: null,
  prixParUnite: 3667,
  codeBarres: "6009999999990",
};
const sansCode: Packaging = { ...carton, id: "k2", nom: "Pack", codeBarres: null };

afterEach(() => vi.unstubAllGlobals());

describe("ProductCodeActions — produit sans code-barres", () => {
  const bare: Product = { ...product, codeBarres: null, codeInterne: false };

  it("explique et propose de générer un code interne", async () => {
    const { calls } = stubApi({
      "POST /api/products/p1/internal-code": { ...product },
    });
    renderWithProviders(<ProductCodeActions product={bare} packagings={[]} />);

    expect(screen.getByText(/n'a pas de code-barres/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Étiquette" })).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Générer un code interne" }),
    );

    expect(calls).toEqual([
      { method: "POST", url: "/api/products/p1/internal-code", body: {} },
    ]);
  });

  it("signale l'échec de la génération", async () => {
    stubApi({
      "POST /api/products/p1/internal-code": apiError(
        409,
        "CONFLICT",
        "Ce produit a déjà un code-barres.",
      ),
    });
    renderWithProviders(<ProductCodeActions product={bare} packagings={[]} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Générer un code interne" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible de générer le code.",
    );
  });
});

describe("ProductCodeActions — produit avec un code-barres", () => {
  async function openSheet(packagings: Packaging[] = []) {
    renderWithProviders(<ProductCodeActions product={product} packagings={packagings} />);
    await userEvent.click(screen.getByRole("button", { name: "Étiquette" }));
    return screen.getByRole("dialog", { name: "Étiquettes" });
  }

  it("ne propose plus de générer un code", () => {
    renderWithProviders(<ProductCodeActions product={product} packagings={[]} />);

    expect(
      screen.queryByRole("button", { name: "Générer un code interne" }),
    ).not.toBeInTheDocument();
  });

  it("ouvre le PDF de 24 étiquettes par défaut, dans un nouvel onglet, par le proxy", async () => {
    const sheet = await openSheet();
    const link = within(sheet).getByRole("link", { name: "Télécharger le PDF" });

    expect(link).toHaveAttribute("href", "/api/products/p1/labels?copies=24");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(within(sheet).getByText("1 page A4")).toBeInTheDocument();
  });

  it("calcule le nombre de pages et suit le nombre saisi", async () => {
    const sheet = await openSheet();
    const input = within(sheet).getByLabelText("Nombre d'étiquettes");
    await userEvent.clear(input);
    await userEvent.type(input, "60");

    expect(within(sheet).getByText("3 pages A4")).toBeInTheDocument();
    expect(
      within(sheet).getByRole("link", { name: "Télécharger le PDF" }),
    ).toHaveAttribute("href", "/api/products/p1/labels?copies=60");
  });

  it("désactive le PDF quand le nombre est invalide (0, plus de 240, texte)", async () => {
    const sheet = await openSheet();
    const input = within(sheet).getByLabelText("Nombre d'étiquettes");
    for (const text of ["0", "241", "abc"]) {
      await userEvent.clear(input);
      await userEvent.type(input, text);

      expect(
        within(sheet).queryByRole("link", { name: "Télécharger le PDF" }),
      ).not.toBeInTheDocument();
      expect(within(sheet).getByText("Un nombre entier de 1 à 240.")).toBeInTheDocument();
    }
  });

  it("propose d'étiqueter un carton, seulement s'il a son propre code-barres", async () => {
    const sheet = await openSheet([carton, sansCode]);

    expect(
      within(sheet).getByRole("radio", { name: /Eau minérale 1,5 l$/ }),
    ).toBeChecked();
    expect(within(sheet).getByRole("radio", { name: /— Carton/ })).toBeInTheDocument();
    expect(
      within(sheet).queryByRole("radio", { name: /— Pack/ }),
    ).not.toBeInTheDocument();

    await userEvent.click(within(sheet).getByRole("radio", { name: /— Carton/ }));
    expect(
      within(sheet).getByRole("link", { name: "Télécharger le PDF" }),
    ).toHaveAttribute("href", "/api/products/p1/labels?copies=24&packagingId=k1");
  });

  it("sans carton étiquetable, pas de choix à faire", async () => {
    const sheet = await openSheet([sansCode]);

    expect(within(sheet).queryByRole("radio")).not.toBeInTheDocument();
  });
});
