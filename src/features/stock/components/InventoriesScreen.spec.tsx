import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { InventorySummary } from "../api/inventory-schemas";
import { InventoriesScreen } from "./InventoriesScreen";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const validated: InventorySummary = {
  id: "i2",
  numero: "INV-002",
  statut: "VALIDE",
  note: null,
  creePar: "Fodé",
  validePar: "Fodé",
  produits: 12,
  ecarts: 3,
  valeurEcart: -24000,
  createdAt: "2026-11-20T09:00:00.000Z",
  valideLe: "2026-11-20T11:00:00.000Z",
};
const open: InventorySummary = {
  ...validated,
  id: "i3",
  numero: "INV-003",
  statut: "EN_COURS",
  produits: 4,
  ecarts: null,
  valeurEcart: null,
  validePar: null,
  valideLe: null,
  createdAt: "2026-12-01T09:00:00.000Z",
};

function setup(
  searchParams = "",
  items: InventorySummary[] = [open, validated],
  extra = {},
) {
  const api = stubApi({
    "GET /api/inventories": () => pageOf(items, { page: 1, total: items.length }),
    ...extra,
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams}>
      <InventoriesScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("InventoriesScreen", () => {
  beforeEach(() => push.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("liste l'historique : numéro, date, produits comptés, auteur, état et valeur", async () => {
    setup();

    const done = (await screen.findByText(/INV-002/)).closest("a") as HTMLElement;
    expect(done).toHaveAttribute("href", "/stock/inventaires/fiche?id=i2");
    expect(within(done).getByText(/20\/11\/2026/)).toBeInTheDocument();
    expect(within(done).getByText("12 produits comptés · Fodé")).toBeInTheDocument();
    expect(within(done).getByText("Validé")).toBeInTheDocument();
    expect(plain(within(done).getByText(/24\s000/).textContent)).toBe("-24 000 GNF");

    const current = screen.getByText(/INV-003/).closest("a") as HTMLElement;
    expect(within(current).getByText("En cours")).toBeInTheDocument();
    expect(within(current).queryByText(/GNF/)).not.toBeInTheDocument();
  });

  it("interroge l'API : du plus récent au plus ancien, 20 par page", async () => {
    const { calls } = setup();
    await screen.findByText(/INV-002/);

    const url = new URL(
      calls.find((c) => c.url.startsWith("/api/inventories"))?.url ?? "",
      "http://x",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      sortOrder: "desc",
      page: "1",
      limit: "20",
    });
  });

  it("la recherche et l'état de l'adresse partent vers l'API", async () => {
    const { calls } = setup("?q=inv&statut=VALIDE");
    await screen.findByText(/INV-002/);

    await waitFor(() => {
      const last = calls.filter((c) => c.url.startsWith("/api/inventories")).at(-1);
      expect(
        Object.fromEntries(new URL(last?.url ?? "", "http://x").searchParams),
      ).toMatchObject({ search: "inv", statut: "VALIDE" });
    });
  });

  it("le filtre propose les trois états", async () => {
    setup();
    await screen.findByText(/INV-002/);

    await userEvent.click(screen.getByRole("button", { name: /Filtres/ }));

    const dialog = await screen.findByRole("dialog");
    for (const name of ["En cours", "Validé", "Abandonné"]) {
      expect(within(dialog).getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("« + » ouvre une nouvelle session et va dessus", async () => {
    setup("", [validated], {
      "POST /api/inventories": { ...open, lignes: [], nbEcarts: 0, totalEcart: 0 },
    });
    await screen.findByText(/INV-002/);

    await userEvent.click(screen.getByRole("button", { name: "Nouvel inventaire" }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/stock/inventaires/fiche?id=i3"),
    );
  });

  it("une session est déjà en cours : on va dessus au lieu d'en créer une autre", async () => {
    setup("", [open], {
      "POST /api/inventories": apiError(
        409,
        "INVENTORY_ALREADY_OPEN",
        "Un inventaire est déjà en cours.",
        { inventoryId: "i3" },
      ),
    });
    await screen.findByText(/INV-003/);

    await userEvent.click(screen.getByRole("button", { name: "Nouvel inventaire" }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/stock/inventaires/fiche?id=i3"),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("une autre erreur à la création est dite, sans quitter l'écran", async () => {
    setup("", [validated], {
      "POST /api/inventories": apiError(500, "INTERNAL", "Erreur"),
    });
    await screen.findByText(/INV-002/);

    await userEvent.click(screen.getByRole("button", { name: "Nouvel inventaire" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible d'ouvrir un inventaire.",
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("aucun inventaire : message simple", async () => {
    setup("", []);

    expect(
      await screen.findByText("Aucun inventaire pour le moment."),
    ).toBeInTheDocument();
  });
});
