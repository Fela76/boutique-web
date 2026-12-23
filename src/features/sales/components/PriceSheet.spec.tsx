import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import type { CartLine } from "../lib/cart";
import { PriceSheet } from "./PriceSheet";

const line: CartLine = {
  key: "riz",
  productId: "riz",
  packagingId: null,
  nom: "Riz 50 kg",
  libelle: "sac",
  quantiteBase: 1,
  decimal: false,
  quantiteSaisie: 1,
  prixUnitaire: 350_000,
  prixMin: 320_000,
  tarif: "DETAIL",
  minimums: { DETAIL: 320_000, GROS: 320_000 },
  tarifChoisi: false,
  cout: 300_000,
};

async function typePrice(value: string, isAdmin: boolean) {
  const onSave = vi.fn();
  renderWithProviders(
    <PriceSheet line={line} isAdmin={isAdmin} onSave={onSave} onClose={vi.fn()} />,
  );
  const field = screen.getByLabelText("Prix de vente (sac)");
  await userEvent.clear(field);
  await userEvent.type(field, value);
  return onSave;
}

describe("PriceSheet", () => {
  it("le vendeur applique 330 000", async () => {
    const onSave = await typePrice("330000", false);
    await userEvent.click(screen.getByRole("button", { name: "Appliquer ce prix" }));
    expect(onSave).toHaveBeenCalledWith(330_000);
  });

  it("le vendeur ne peut pas appliquer 310 000", async () => {
    await typePrice("310000", false);
    expect(screen.getByRole("alert")).toHaveTextContent("Prix trop bas");
    expect(screen.getByRole("button", { name: "Appliquer ce prix" })).toBeDisabled();
  });

  it("le vendeur ne voit jamais « Vente à perte »", async () => {
    await typePrice("290000", false);
    expect(screen.queryByText(/Vente à perte/)).not.toBeInTheDocument();
  });

  it("l'admin est prévenu sous le minimum et peut vendre quand même", async () => {
    const onSave = await typePrice("310000", true);
    expect(screen.getByRole("alert")).toHaveTextContent("sous le prix minimum");
    await userEvent.click(screen.getByRole("button", { name: "Vendre quand même" }));
    expect(onSave).toHaveBeenCalledWith(310_000);
  });

  it("l'admin voit « Vente à perte » sous le coût", async () => {
    await typePrice("290000", true);
    expect(screen.getByRole("alert")).toHaveTextContent("Vente à perte");
  });
});

describe("PriceSheet : saisie immédiate", () => {
  it("met le curseur dans le champ du prix dès l'ouverture, sans toucher à rien", () => {
    renderWithProviders(
      <PriceSheet
        line={{ ...line, prixUnitaire: null }}
        isAdmin={false}
        onSave={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByLabelText("Prix de vente (sac)")).toHaveFocus();
  });

  it("sélectionne un prix déjà écrit, pour que la première touche le remplace", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    renderWithProviders(
      <PriceSheet line={line} isAdmin={false} onSave={onSave} onClose={vi.fn()} />,
    );
    const field = screen.getByLabelText("Prix de vente (sac)");
    expect(field).toHaveFocus();
    await user.keyboard("400000");
    expect(field).toHaveValue("400000");
  });
});
