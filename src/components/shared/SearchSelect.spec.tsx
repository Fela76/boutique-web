import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { SearchSelect, type SelectOption } from "./SearchSelect";

const options: SelectOption[] = [
  { id: "u1", label: "pièce" },
  { id: "u2", label: "boîte" },
  { id: "u3", label: "kg" },
];

function Harness({
  onCreate,
  initial = null,
}: {
  onCreate?: (name: string) => Promise<SelectOption>;
  initial?: string | null;
}) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <SearchSelect
      label="Unité de vente"
      placeholder="Choisir une unité"
      clearLabel="Retirer"
      options={options}
      value={value}
      onChange={setValue}
      {...(onCreate !== undefined ? { onCreate } : {})}
    />
  );
}

describe("SearchSelect", () => {
  it("montre le texte d'attente, puis le choix fait", async () => {
    renderWithProviders(<Harness />);
    const button = screen.getByRole("button", { name: /Choisir une unité/ });
    await userEvent.click(button);
    const sheet = screen.getByRole("dialog", { name: "Unité de vente" });
    await userEvent.click(within(sheet).getByRole("button", { name: "kg" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /kg/ })).toBeInTheDocument();
  });

  it("cherche sans tenir compte des accents ni de la casse", async () => {
    renderWithProviders(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: /Choisir une unité/ }));
    await userEvent.type(screen.getByRole("searchbox", { name: "Rechercher" }), "BOITE");

    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByRole("button", { name: "boîte" })).toBeInTheDocument();
    expect(within(sheet).queryByRole("button", { name: "kg" })).not.toBeInTheDocument();
  });

  it("dit « Aucun résultat » quand rien ne correspond et qu'on ne peut pas créer", async () => {
    renderWithProviders(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: /Choisir une unité/ }));
    await userEvent.type(screen.getByRole("searchbox", { name: "Rechercher" }), "zzz");

    expect(screen.getByText("Aucun résultat.")).toBeInTheDocument();
  });

  it("propose « Créer » pour un nom inconnu, crée et choisit l'élément", async () => {
    const onCreate = vi.fn(() => Promise.resolve({ id: "u9", label: "planche" }));
    renderWithProviders(<Harness onCreate={onCreate} />);
    await userEvent.click(screen.getByRole("button", { name: /Choisir une unité/ }));
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Rechercher" }),
      " planche ",
    );
    await userEvent.click(screen.getByRole("button", { name: "Créer « planche »" }));

    expect(onCreate).toHaveBeenCalledWith("planche");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("ne propose pas de créer un nom qui existe déjà, accents et casse ignorés", async () => {
    renderWithProviders(<Harness onCreate={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: /Choisir une unité/ }));
    await userEvent.type(screen.getByRole("searchbox", { name: "Rechercher" }), "PIECE");

    expect(screen.queryByRole("button", { name: /Créer/ })).not.toBeInTheDocument();
  });

  it("permet de retirer un choix facultatif", async () => {
    renderWithProviders(<Harness initial="u3" />);
    await userEvent.click(screen.getByRole("button", { name: /kg/ }));
    await userEvent.click(screen.getByRole("button", { name: "Retirer" }));

    expect(screen.getByRole("button", { name: /Choisir une unité/ })).toBeInTheDocument();
  });
});
