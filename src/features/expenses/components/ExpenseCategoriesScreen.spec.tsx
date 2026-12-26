import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { ExpenseCategoriesScreen } from "./ExpenseCategoriesScreen";

const categories = [
  { id: "k1", nom: "Loyer", actif: true, depenses: 3 },
  { id: "k2", nom: "Ancienne", actif: false, depenses: 0 },
];

function setup(extra: Record<string, unknown> = {}) {
  const api = stubApi({ "GET /api/expense-categories": categories, ...extra });
  renderWithProviders(<ExpenseCategoriesScreen />);
  return api;
}

describe("ExpenseCategoriesScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("liste les catégories avec leur nombre de dépenses et leur état", async () => {
    setup();

    expect(await screen.findByText("3 dépenses")).toBeInTheDocument();
    expect(screen.getByText("Aucune dépense")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Désactivée")).toBeInTheDocument();
  });

  it("crée une catégorie", async () => {
    const { calls } = setup({
      "POST /api/expense-categories": { id: "k9", nom: "Eau", actif: true, depenses: 0 },
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Ajouter une catégorie" }),
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Nom de la catégorie"), "Eau");
    await userEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "POST")?.body).toEqual({ nom: "Eau" }),
    );
  });

  it("un nom déjà pris : le message du serveur", async () => {
    setup({
      "POST /api/expense-categories": apiError(
        409,
        "NAME_ALREADY_USED",
        "Une catégorie « Loyer » existe déjà.",
      ),
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Ajouter une catégorie" }),
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Nom de la catégorie"), "loyer");
    await userEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("existe déjà");
  });

  it("désactiver une catégorie envoie actif: false (jamais de suppression)", async () => {
    const { calls } = setup({
      "PATCH /api/expense-categories/k1": { ...categories[0], actif: false },
    });

    await userEvent.click(await screen.findByText("Loyer"));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(/elle se désactive, elle ne se supprime pas/),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Désactiver" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ actif: false }),
    );
  });

  it("un nom vide est refusé sans appel au serveur", async () => {
    const { calls } = setup();

    await userEvent.click(
      await screen.findByRole("button", { name: "Ajouter une catégorie" }),
    );
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Enregistrer",
      }),
    );

    expect(await screen.findByText("Ce champ est obligatoire.")).toBeInTheDocument();
    expect(calls.filter((c) => c.method === "POST")).toEqual([]);
  });
});
