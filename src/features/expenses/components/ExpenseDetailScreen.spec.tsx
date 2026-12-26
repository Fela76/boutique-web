import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Expense } from "../api/schemas";
import { ExpenseDetailScreen } from "./ExpenseDetailScreen";

const expense: Expense = {
  id: "e1",
  categoryId: "k1",
  categorie: "Loyer",
  montant: 150_000,
  moyen: "ORANGE_MONEY",
  date: "2026-12-02",
  description: "Loyer de décembre",
  creePar: "Admin",
  annulation: null,
  createdAt: "2026-12-02T09:00:00.000Z",
};
const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

function setup(data: Expense = expense, extra: Record<string, unknown> = {}) {
  const api = stubApi({ "GET /api/expenses/e1": data, ...extra });
  renderWithProviders(<ExpenseDetailScreen id="e1" />);
  return api;
}

describe("ExpenseDetailScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("montre la catégorie, le montant, la date, le moyen, l'auteur et la description", async () => {
    setup();

    expect(await screen.findByText("Loyer")).toBeInTheDocument();
    expect(plain(screen.getByText(/150\s000/).textContent)).toBe("150 000 GNF");
    expect(screen.getByText("02/12/2026")).toBeInTheDocument();
    expect(screen.getByText("Orange Money")).toBeInTheDocument();
    expect(screen.getByText("Loyer de décembre")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Modifier" })).toHaveAttribute(
      "href",
      "/depenses/fiche/modifier?id=e1",
    );
  });

  it("annuler avec un motif : la dépense se relit annulée", async () => {
    let cancelled = false;
    const after: Expense = {
      ...expense,
      annulation: {
        le: "2026-12-03T08:00:00.000Z",
        motif: "Saisie en double",
        par: "Admin",
      },
    };
    const { calls } = setup(expense, {
      "GET /api/expenses/e1": () => (cancelled ? after : expense),
      "POST /api/expenses/e1/cancel": () => {
        cancelled = true;
        return after;
      },
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Annuler la dépense" }),
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(
      within(dialog).getByLabelText("Motif de l'annulation *"),
      "Saisie en double",
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Annuler cette dépense" }),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({
      motif: "Saisie en double",
    });
    expect((await screen.findAllByText("Dépense annulée.")).length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: "Annuler la dépense" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Modifier" })).not.toBeInTheDocument();
  });

  it("le motif est obligatoire : rien n'est envoyé sans lui", async () => {
    const { calls } = setup();

    await userEvent.click(
      await screen.findByRole("button", { name: "Annuler la dépense" }),
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Annuler cette dépense" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Ce champ est obligatoire",
    );
    expect(calls.filter((c) => c.method === "POST")).toEqual([]);
  });

  it("déjà annulée ailleurs : le dit clairement", async () => {
    setup(expense, {
      "POST /api/expenses/e1/cancel": apiError(409, "EXPENSE_CANCELLED", "Déjà."),
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Annuler la dépense" }),
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(
      within(dialog).getByLabelText("Motif de l'annulation *"),
      "Erreur",
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Annuler cette dépense" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("déjà annulée");
  });

  it("une dépense inconnue : message clair", async () => {
    stubApi({ "GET /api/expenses/e1": apiError(404, "NOT_FOUND", "Introuvable.") });
    renderWithProviders(<ExpenseDetailScreen id="e1" />);

    expect(await screen.findByText("Cette dépense n'existe pas.")).toBeInTheDocument();
  });
});
