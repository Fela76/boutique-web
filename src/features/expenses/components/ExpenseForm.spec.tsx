import "fake-indexeddb/auto";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/offline/db";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Expense } from "../api/schemas";
import { ExpenseForm } from "./ExpenseForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const me = {
  id: "u1",
  nom: "Admin",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: "d1",
  mustChangePassword: false,
  permissions: ["expenses.manage"],
};
const categories = [
  { id: "k1", nom: "Loyer", actif: true, depenses: 1 },
  { id: "k3", nom: "Ancienne", actif: false, depenses: 2 },
];
const saved: Expense = {
  id: "e9",
  categoryId: "k1",
  categorie: "Loyer",
  montant: 150_000,
  moyen: "ESPECES",
  date: "2026-12-02",
  description: null,
  creePar: "Admin",
  annulation: null,
  createdAt: "2026-12-02T09:00:00.000Z",
};

function setup(extra: Record<string, unknown> = {}, expense?: Expense) {
  const api = stubApi({
    "GET /api/auth/me": me,
    "GET /api/expense-categories": categories,
    "POST /api/expenses": saved,
    "PATCH /api/expenses/e9": saved,
    ...extra,
  });
  renderWithProviders(<ExpenseForm {...(expense !== undefined ? { expense } : {})} />);
  return api;
}

const writes = <T extends { method: string }>(calls: T[]): T[] =>
  calls.filter((c) => c.method !== "GET");

async function chooseCategory(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole("button", { name: /Catégorie/ }));
  await userEvent.click(await screen.findByText(name));
}

describe("ExpenseForm", () => {
  beforeEach(async () => {
    push.mockReset();
    await Promise.all(getDb().tables.map((table) => table.clear()));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("enregistre une dépense : catégorie, montant, moyen, date, description", async () => {
    const { calls } = setup();

    await chooseCategory("Loyer");
    await userEvent.type(screen.getByLabelText("Montant (GNF) *"), "150000");
    await userEvent.click(screen.getByRole("radio", { name: "Orange Money" }));
    await userEvent.type(screen.getByLabelText("Description"), "Loyer de décembre");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la dépense" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/depenses/e9"));
    const body = writes(calls)[0]?.body as Record<string, unknown>;
    expect(body).toMatchObject({
      categoryId: "k1",
      montant: 150_000,
      moyen: "ORANGE_MONEY",
      description: "Loyer de décembre",
    });
    expect(body["id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("les champs obligatoires sont vérifiés : rien n'est envoyé", async () => {
    const { calls } = setup();

    await userEvent.click(
      await screen.findByRole("button", { name: "Enregistrer la dépense" }),
    );

    expect(await screen.findByText("Choisissez une catégorie.")).toBeInTheDocument();
    expect(screen.getByText(/Indiquez un montant/)).toBeInTheDocument();
    expect(writes(calls)).toEqual([]);
  });

  it("une catégorie désactivée n'est pas proposée pour une nouvelle dépense", async () => {
    setup();

    await userEvent.click(await screen.findByRole("button", { name: /Catégorie/ }));

    expect(await screen.findByText("Loyer")).toBeInTheDocument();
    expect(screen.queryByText("Ancienne")).not.toBeInTheDocument();
  });

  it("sans réseau : la dépense est gardée sur l'appareil et mise en file (expense.create)", async () => {
    stubApi({
      "GET /api/auth/me": me,
      "GET /api/expense-categories": categories,
      "POST /api/expenses": () => {
        throw new TypeError("Failed to fetch");
      },
    });
    renderWithProviders(<ExpenseForm />);

    await chooseCategory("Loyer");
    await userEvent.type(screen.getByLabelText("Montant (GNF) *"), "50000");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la dépense" }));

    expect(await screen.findByText(/partira vers le serveur/)).toBeInTheDocument();
    const [op] = await getDb().outbox.toArray();
    expect(op).toMatchObject({ type: "expense.create", userId: "u1", status: "pending" });
    expect(op?.payload).toMatchObject({ categoryId: "k1", montant: 50_000 });
    expect(op?.entityId).toBe((op?.payload as { id: string }).id);
  });

  it("en modification : la dépense est préremplie et la mise à jour part en PATCH", async () => {
    const { calls } = setup({}, saved);

    expect(await screen.findByLabelText("Montant (GNF) *")).toHaveValue("150000");
    const amount = screen.getByLabelText("Montant (GNF) *");
    await userEvent.clear(amount);
    await userEvent.type(amount, "175000");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/depenses/e9"));
    expect(writes(calls)[0]).toMatchObject({ method: "PATCH", url: "/api/expenses/e9" });
    expect(writes(calls)[0]?.body).toMatchObject({ montant: 175_000, categoryId: "k1" });
  });

  it("une erreur du serveur est dite sans quitter le formulaire", async () => {
    setup({ "POST /api/expenses": apiError(500, "INTERNAL", "Erreur") });

    await chooseCategory("Loyer");
    await userEvent.type(screen.getByLabelText("Montant (GNF) *"), "1000");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la dépense" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible d'enregistrer la dépense.",
    );
    expect(push).not.toHaveBeenCalled();
    expect(
      within(document.body).queryByText(/partira vers le serveur/),
    ).not.toBeInTheDocument();
  });
});
