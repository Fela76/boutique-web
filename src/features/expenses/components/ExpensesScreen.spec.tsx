import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Expense } from "../api/schemas";
import { ExpensesScreen } from "./ExpensesScreen";

const expense = (p: Partial<Expense> & { id: string }): Expense => ({
  categoryId: "k1",
  categorie: "Loyer",
  montant: 150_000,
  moyen: "ESPECES",
  date: "2026-12-02",
  description: null,
  creePar: "Admin",
  annulation: null,
  createdAt: "2026-12-02T09:00:00.000Z",
  ...p,
});

const items = [
  expense({ id: "e1", description: "Loyer de décembre" }),
  expense({
    id: "e2",
    categorie: "Transport",
    categoryId: "k2",
    montant: 30_000,
    annulation: { le: "2026-12-03T08:00:00.000Z", motif: "Doublon", par: "Admin" },
  }),
];

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

function setup(searchParams = "", rows: Expense[] = items) {
  const api = stubApi({
    "GET /api/expenses": () => pageOf(rows, { page: 1, total: rows.length }),
    "GET /api/expenses/summary": {
      total: 150_000,
      nombre: 1,
      parCategorie: [{ categoryId: "k1", categorie: "Loyer", total: 150_000, nombre: 1 }],
    },
    "GET /api/expense-categories": [
      { id: "k1", nom: "Loyer", actif: true, depenses: 1 },
      { id: "k2", nom: "Transport", actif: true, depenses: 1 },
    ],
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams} hasMemory>
      <ExpensesScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const listCalls = (calls: { url: string }[]) =>
  calls
    .filter((c) => /^\/api\/expenses(\?|$)/.test(c.url))
    .map((c) => new URL(c.url, "http://x"));

describe("ExpensesScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("le total de la période et les plus grosses catégories", async () => {
    setup();

    const card = (await screen.findByText("Total des dépenses"))
      .parentElement as HTMLElement;
    expect(plain(card.textContent)).toContain("150 000 GNF");
    expect(plain(card.textContent)).toContain("Loyer 150 000 GNF");
  });

  it("liste les dépenses ; une annulée est barrée et marquée", async () => {
    setup();

    const row = (await screen.findByText(/Loyer de décembre/)).closest(
      "a",
    ) as HTMLElement;
    expect(row).toHaveAttribute("href", "/depenses/e1");
    expect(plain(within(row).getByText(/150\s000/).textContent)).toBe("150 000 GNF");
    const cancelled = screen.getByText("Transport").closest("a") as HTMLElement;
    expect(within(cancelled).getByText("Annulée")).toBeInTheDocument();
  });

  it("par défaut : ce mois, du plus récent au plus ancien, 20 par page", async () => {
    const { calls } = setup();
    await screen.findByText(/Loyer de décembre/);

    const params = Object.fromEntries(listCalls(calls)[0]?.searchParams ?? []);
    expect(params).toMatchObject({
      sortBy: "date",
      sortOrder: "desc",
      page: "1",
      limit: "20",
    });
    expect(params.from).toMatch(/-01$/);
  });

  it("changer de période relance la liste", async () => {
    const { calls } = setup();
    await screen.findByText(/Loyer de décembre/);

    await userEvent.click(screen.getByRole("radio", { name: "Cette année" }));

    await waitFor(() =>
      expect(listCalls(calls).at(-1)?.searchParams.get("from")).toMatch(/-01-01$/),
    );
  });

  it("recherche, catégorie, statut et tri partent vers l'API", async () => {
    const { calls } = setup("?q=loyer&categorie=k1&statut=ACTIVE&tri=montant-desc");
    await screen.findByText(/Loyer de décembre/);

    await waitFor(() => {
      expect(
        Object.fromEntries(listCalls(calls).at(-1)?.searchParams ?? []),
      ).toMatchObject({
        search: "loyer",
        categoryId: "k1",
        statut: "ACTIVE",
        sortBy: "montant",
        sortOrder: "desc",
      });
    });
  });

  it("les boutons mènent à la saisie et aux catégories", async () => {
    setup();

    expect(await screen.findByRole("link", { name: "Nouvelle dépense" })).toHaveAttribute(
      "href",
      "/depenses/nouveau",
    );
    expect(screen.getByRole("link", { name: "Catégories de dépenses" })).toHaveAttribute(
      "href",
      "/depenses/categories",
    );
  });

  it("aucune dépense : message simple", async () => {
    setup("", []);

    expect(
      await screen.findByText("Aucune dépense sur cette période."),
    ).toBeInTheDocument();
  });
});
