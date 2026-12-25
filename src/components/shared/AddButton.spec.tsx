import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AddButton } from "./AddButton";

describe("AddButton", () => {
  it("garde le libellé entier comme nom accessible, même avec un libellé court pour la tablette", () => {
    render(
      <AddButton
        href="/reglages/utilisateurs/nouveau"
        label="Ajouter un utilisateur"
        tabletLabel="Ajouter"
      />,
    );

    const link = screen.getByRole("link", { name: "Ajouter un utilisateur" });
    expect(link).toHaveAttribute("href", "/reglages/utilisateurs/nouveau");
    // Les deux libellés existent : l'un s'affiche sur tablette, l'autre sur ordinateur.
    expect(screen.getByText("Ajouter")).toBeInTheDocument();
    expect(screen.getByText("Ajouter un utilisateur")).toBeInTheDocument();
  });
});
