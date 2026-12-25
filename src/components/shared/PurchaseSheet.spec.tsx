import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/render";
import { PurchaseSheet, type SheetGroup } from "./PurchaseSheet";

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

const withSupplier: SheetGroup = {
  key: "s1",
  fournisseur: "Grossiste Diallo",
  lignes: [
    { key: "a", nom: "Riz", stock: "3 kg", quantite: "2 sacs", cout: 500_000 },
    { key: "b", nom: "Huile", stock: "0 litre", quantite: "1 carton", cout: 180_000 },
  ],
};

describe("PurchaseSheet (feuille à imprimer)", () => {
  it("écrit le fournisseur, les lignes et le total estimé", () => {
    renderWithProviders(<PurchaseSheet groups={[withSupplier]} active />);

    expect(screen.getByText("Fournisseur : Grossiste Diallo")).toBeInTheDocument();
    expect(screen.getByText("Riz")).toBeInTheDocument();
    expect(screen.getByText("2 sacs")).toBeInTheDocument();
    expect(plain(screen.getByText(/^Total estimé/).textContent)).toBe(
      "Total estimé : 680 000 GNF",
    );
    expect(screen.queryByText(/prix inconnu/)).not.toBeInTheDocument();
  });

  it("sans fournisseur : aucune ligne « Fournisseur »", () => {
    renderWithProviders(
      <PurchaseSheet groups={[{ ...withSupplier, fournisseur: null }]} active />,
    );

    expect(screen.queryByText(/Fournisseur/)).not.toBeInTheDocument();
    expect(screen.getByText("Riz")).toBeInTheDocument();
  });

  it("un prix inconnu s'écrit « — », n'entre pas dans le total, et la feuille le dit", () => {
    renderWithProviders(
      <PurchaseSheet
        groups={[
          {
            key: "x",
            fournisseur: null,
            lignes: [
              { key: "a", nom: "Riz", stock: null, quantite: "2 sacs", cout: 500_000 },
              { key: "b", nom: "Sel", stock: null, quantite: "5 kg", cout: null },
            ],
          },
        ]}
        active
      />,
    );

    expect(screen.getByText("—")).toBeInTheDocument();
    expect(plain(screen.getByText(/^Total estimé/).textContent)).toBe(
      "Total estimé : 500 000 GNF",
    );
    expect(screen.getByText(/prix inconnu/)).toBeInTheDocument();
    // Aucun stock connu : la colonne n'existe pas.
    expect(screen.queryByText("En stock")).not.toBeInTheDocument();
  });

  it("plusieurs fournisseurs : une section chacun et un total général ; « only » en garde un", () => {
    const other: SheetGroup = { ...withSupplier, key: "s2", fournisseur: "Camara" };
    const { unmount } = renderWithProviders(
      <PurchaseSheet groups={[withSupplier, other]} active />,
    );
    expect(screen.getByText("Fournisseur : Camara")).toBeInTheDocument();
    expect(plain(screen.getByText(/^Total général/).textContent)).toBe(
      "Total général estimé : 1 360 000 GNF",
    );

    unmount();
    renderWithProviders(
      <PurchaseSheet groups={[withSupplier, other]} only="s2" active />,
    );
    expect(screen.queryByText("Fournisseur : Grossiste Diallo")).not.toBeInTheDocument();
    expect(screen.queryByText(/^Total général/)).not.toBeInTheDocument();
  });

  it("hors impression, rien n'est posé dans la page", () => {
    renderWithProviders(<PurchaseSheet groups={[withSupplier]} active={false} />);
    expect(screen.queryByText("Riz")).not.toBeInTheDocument();
  });
});
