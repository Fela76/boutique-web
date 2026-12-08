import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/render";
import { Input } from "./input";

describe("champ de mot de passe", () => {
  it("masqué au départ ; l'œil montre puis cache la saisie", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Input type="password" aria-label="Mot de passe" />);
    const field = screen.getByLabelText("Mot de passe");
    await user.type(field, "secret1");
    expect(field).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    expect(field).toHaveAttribute("type", "text");
    expect(field).toHaveValue("secret1");
    expect(field).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Masquer le mot de passe" }));
    expect(field).toHaveAttribute("type", "password");
  });

  it("les autres champs n'ont pas d'œil", () => {
    renderWithProviders(<Input aria-label="Nom" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
