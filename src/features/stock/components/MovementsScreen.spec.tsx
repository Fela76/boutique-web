import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Movement } from "../api/schemas";
import { movement } from "@/test/movement";
import { MovementsScreen } from "./MovementsScreen";

const sortie = movement({ id: "m1" });
const reception = movement({
  id: "m2",
  type: "RECEPTION",
  quantite: 24,
  stockAvant: 7,
  stockApres: 31,
  motif: null,
  annulable: true,
  produit: { id: "p2", nom: "Riz en vrac", unite: "kg", decimale: true },
  utilisateur: { id: "u2", nom: "Aminata" },
});
const users = [
  { id: "u1", nom: "Fodé" },
  { id: "u2", nom: "Aminata" },
];

function setup(searchParams = "", items: Movement[] = [sortie, reception]) {
  const api = stubApi({
    "GET /api/stock/movements": () => pageOf(items, { page: 1, total: items.length }),
    "GET /api/users": pageOf(users, { page: 1, total: 2 }),
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams} hasMemory>
      <MovementsScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const movementCalls = (calls: { url: string }[]) =>
  calls
    .filter((call) => call.url.startsWith("/api/stock/movements"))
    .map((call) => new URL(call.url, "http://x"));

describe("MovementsScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("liste les mouvements : produit, type, qui, quand, motif et quantité signée", async () => {
    setup();

    const row = (await screen.findByText("Savon Lux")).closest("a") as HTMLElement;
    expect(row).toHaveAttribute("href", "/stock/mouvements/m1");
    expect(within(row).getByText("Sortie hors vente")).toBeInTheDocument();
    expect(within(row).getByText(/Fodé/)).toBeInTheDocument();
    expect(within(row).getByText(/Produit endommagé/)).toBeInTheDocument();
    expect(within(row).getByText("−3")).toBeInTheDocument();

    const receptionRow = screen.getByText("Riz en vrac").closest("a") as HTMLElement;
    expect(within(receptionRow).getByText("Réception achat")).toBeInTheDocument();
    expect(within(receptionRow).getByText("+24")).toBeInTheDocument();
    expect(screen.getByText("2 mouvements")).toBeInTheDocument();
  });

  it("l'heure s'affiche à l'heure de Conakry", async () => {
    setup();

    const row = (await screen.findByText("Savon Lux")).closest("a") as HTMLElement;

    expect(within(row).getByText(/01\/12\/2026 à 10:15/)).toBeInTheDocument();
  });

  it("un mouvement déjà annulé le dit", async () => {
    setup("", [movement({ id: "m3", annuleParId: "m9", annulable: false })]);

    const row = (await screen.findByText("Savon Lux")).closest("a") as HTMLElement;

    expect(within(row).getByText(/annulé/)).toBeInTheDocument();
  });

  it("interroge l'API : du plus récent au plus ancien, 20 par page", async () => {
    const { calls } = setup();
    await screen.findByText("Savon Lux");

    const [first] = movementCalls(calls);
    expect(Object.fromEntries(first?.searchParams ?? [])).toEqual({
      sortOrder: "desc",
      page: "1",
      limit: "20",
    });
  });

  it("la recherche, le type et l'utilisateur de l'adresse partent vers l'API", async () => {
    const { calls } = setup("?q=savon&type=SORTIE&utilisateur=u1");
    await screen.findByText("Savon Lux");

    await waitFor(() => {
      const last = movementCalls(calls).at(-1);
      expect(Object.fromEntries(last?.searchParams ?? [])).toMatchObject({
        search: "savon",
        type: "SORTIE",
        userId: "u1",
      });
    });
  });

  it("depuis une fiche produit : annonce le produit et propose de revenir à tous", async () => {
    const { calls } = setup("?produit=p1", [sortie]);

    expect(await screen.findByText("Mouvements de : Savon Lux")).toBeInTheDocument();
    expect(movementCalls(calls)[0]?.searchParams.get("productId")).toBe("p1");

    await userEvent.click(screen.getByRole("button", { name: "Tous les produits" }));
    await waitFor(() =>
      expect(screen.queryByText(/Mouvements de :/)).not.toBeInTheDocument(),
    );
  });

  it("le filtre Utilisateur propose les comptes de la boutique", async () => {
    setup();
    await screen.findByText("Savon Lux");

    await userEvent.click(screen.getByRole("button", { name: /Filtres/ }));

    expect(await screen.findByText("Aminata")).toBeInTheDocument();
    expect(screen.getByText("Annulation de mouvement")).toBeInTheDocument();
    expect(screen.getByText("7 derniers jours")).toBeInTheDocument();
  });

  it("aucun mouvement : message simple", async () => {
    setup("", []);

    expect(
      await screen.findByText("Aucun mouvement pour le moment."),
    ).toBeInTheDocument();
  });
});
