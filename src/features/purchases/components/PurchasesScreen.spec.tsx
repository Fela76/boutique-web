import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { PurchaseSummary } from "../api/schemas";
import { PurchasesScreen } from "./PurchasesScreen";

export function purchase(
  partial: Partial<PurchaseSummary> & { id: string },
): PurchaseSummary {
  return {
    numero: "ACH-0001",
    date: "2026-12-01",
    fournisseur: { id: "s1", nom: "Grossiste Diallo" },
    fournisseurLibre: null,
    totalMarchandise: 2_520_000,
    paye: 0,
    resteDu: 2_520_000,
    statutPaiement: "NON_PAYE",
    statutReception: "EN_ATTENTE",
    produits: 2,
    createdAt: "2026-12-01T09:00:00.000Z",
    ...partial,
  };
}

const diallo = purchase({ id: "a1" });
const libre = purchase({
  id: "a2",
  numero: "ACH-0002",
  fournisseur: null,
  fournisseurLibre: "Marché de Madina",
  paye: 100_000,
  totalMarchandise: 100_000,
  resteDu: 0,
  statutPaiement: "PAYE",
  statutReception: "RECU",
  produits: 1,
});
const anonyme = purchase({
  id: "a3",
  numero: "ACH-0003",
  fournisseur: null,
  statutPaiement: "PARTIEL",
  paye: 20_000,
  resteDu: 2_500_000,
  statutReception: "PARTIEL",
});

function setup(searchParams = "", items: PurchaseSummary[] = [diallo, libre, anonyme]) {
  const api = stubApi({
    "GET /api/purchases": () => pageOf(items, { page: 1, total: items.length }),
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams}>
      <PurchasesScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");
const calls = (all: { url: string }[]) =>
  all
    .filter((c) => /^\/api\/purchases(\?|$)/.test(c.url))
    .map((c) => new URL(c.url, "http://x"));

describe("PurchasesScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("liste les achats : numéro, date, fournisseur, total, reste dû et états", async () => {
    setup();

    const row = (await screen.findByText(/ACH-0001/)).closest("a") as HTMLElement;
    expect(row).toHaveAttribute("href", "/achats/fiche?id=a1");
    expect(within(row).getByText(/01\/12\/2026/)).toBeInTheDocument();
    expect(within(row).getByText(/Grossiste Diallo/)).toBeInTheDocument();
    expect(plain(within(row).getByText(/Reste/).textContent)).toBe("Reste 2 520 000 GNF");
    expect(within(row).getByText("Non payé")).toBeInTheDocument();
    expect(within(row).getByText("Pas encore arrivé")).toBeInTheDocument();
  });

  it("le nom libre, ou « Fournisseur non précisé » quand il n'y a rien", async () => {
    setup();

    const row = (await screen.findByText(/ACH-0002/)).closest("a") as HTMLElement;
    expect(within(row).getByText(/Marché de Madina/)).toBeInTheDocument();
    expect(within(row).getByText("Payé")).toBeInTheDocument();
    expect(within(row).getByText("Arrivé")).toBeInTheDocument();
    expect(within(row).queryByText(/Reste/)).not.toBeInTheDocument();

    const none = screen.getByText(/ACH-0003/).closest("a") as HTMLElement;
    expect(within(none).getByText(/Fournisseur non précisé/)).toBeInTheDocument();
    expect(within(none).getByText("Payé en partie")).toBeInTheDocument();
    expect(within(none).getByText("Arrivé en partie")).toBeInTheDocument();
  });

  it("interroge l'API : 20 par page, sans filtre", async () => {
    const { calls: all } = setup();
    await screen.findByText(/ACH-0001/);

    expect(Object.fromEntries(calls(all)[0]?.searchParams ?? [])).toEqual({
      page: "1",
      limit: "20",
    });
  });

  it("recherche, paiement, réception et période de l'adresse partent vers l'API", async () => {
    const { calls: all } = setup("?q=diallo&paiement=PARTIEL&reception=RECU&periode=7j");
    await screen.findByText(/ACH-0001/);

    await waitFor(() => {
      const last = calls(all).at(-1);
      expect(Object.fromEntries(last?.searchParams ?? [])).toMatchObject({
        search: "diallo",
        statutPaiement: "PARTIEL",
        statutReception: "RECU",
      });
      expect(last?.searchParams.get("from")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  it("le filtre propose les états de paiement, de réception et les périodes", async () => {
    setup();
    await screen.findByText(/ACH-0001/);

    await userEvent.click(screen.getByRole("button", { name: /Filtres/ }));

    const dialog = await screen.findByRole("dialog");
    for (const name of [
      "Non payé",
      "Payé en partie",
      "Pas encore arrivé",
      "Arrivé en partie",
      "7 derniers jours",
    ]) {
      expect(within(dialog).getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("le bouton « + » mène au formulaire", async () => {
    setup();

    expect(await screen.findByRole("link", { name: "Nouvel achat" })).toHaveAttribute(
      "href",
      "/achats/nouveau",
    );
  });

  it("aucun achat : message simple", async () => {
    setup("", []);

    expect(await screen.findByText("Aucun achat pour le moment.")).toBeInTheDocument();
  });
});
