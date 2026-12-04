import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { FullScreenSheet } from "./FullScreenSheet";
import { ScreenHeader } from "./ScreenHeader";
import { StatusBadge } from "./StatusBadge";
import { SummaryCard } from "./SummaryCard";

describe("ScreenHeader", () => {
  it("montre le titre, le sous-titre et l'action", () => {
    renderWithProviders(
      <ScreenHeader
        title="Produits"
        subtitle="20 produits"
        action={<button type="button">Ajouter</button>}
      />,
    );
    expect(screen.getByRole("heading", { name: "Produits" })).toBeInTheDocument();
    expect(screen.getByText("20 produits")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ajouter" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Retour" })).not.toBeInTheDocument();
  });

  it("propose la flèche retour quand on lui donne une destination", () => {
    renderWithProviders(<ScreenHeader title="Fiche" backHref="/produits" />);
    expect(screen.getByRole("link", { name: "Retour" })).toHaveAttribute(
      "href",
      "/produits",
    );
  });
});

describe("SummaryCard", () => {
  it("affiche le libellé, le chiffre clé et l'indication", () => {
    renderWithProviders(
      <SummaryCard label="Total des dettes" value="125 000 GNF" hint="3 clients" />,
    );
    expect(screen.getByText("Total des dettes")).toBeInTheDocument();
    expect(screen.getByText("125 000 GNF")).toBeInTheDocument();
    expect(screen.getByText("3 clients")).toBeInTheDocument();
  });
});

describe("StatusBadge", () => {
  it("utilise les jetons de la couleur demandée, neutre par défaut", () => {
    renderWithProviders(
      <>
        <StatusBadge tone="success">Synchronisée</StatusBadge>
        <StatusBadge tone="warning">Stock faible</StatusBadge>
        <StatusBadge tone="danger">Épuisé</StatusBadge>
        <StatusBadge>Brouillon</StatusBadge>
      </>,
    );
    expect(screen.getByText("Synchronisée")).toHaveClass(
      "bg-success-muted",
      "text-success",
    );
    expect(screen.getByText("Stock faible")).toHaveClass(
      "bg-warning-muted",
      "text-warning",
    );
    expect(screen.getByText("Épuisé")).toHaveClass(
      "bg-destructive-muted",
      "text-destructive",
    );
    expect(screen.getByText("Brouillon")).toHaveClass("bg-muted");
  });
});

describe("FullScreenSheet", () => {
  it("ne montre rien tant qu'elle est fermée", () => {
    renderWithProviders(
      <FullScreenSheet open={false} title="Nouveau produit" onClose={vi.fn()}>
        contenu
      </FullScreenSheet>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("montre le titre, le contenu et le bouton d'action collé en bas", () => {
    renderWithProviders(
      <FullScreenSheet
        open
        title="Nouveau produit"
        onClose={vi.fn()}
        footer={<button type="button">Enregistrer</button>}
      >
        contenu
      </FullScreenSheet>,
    );
    expect(screen.getByRole("dialog", { name: "Nouveau produit" })).toBeInTheDocument();
    expect(screen.getByText("contenu")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enregistrer" })).toBeInTheDocument();
  });

  it("se ferme avec la croix et avec la touche Échap", async () => {
    const onClose = vi.fn();
    renderWithProviders(
      <FullScreenSheet open title="Nouveau produit" onClose={onClose}>
        contenu
      </FullScreenSheet>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
