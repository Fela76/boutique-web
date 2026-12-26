import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import type { Customer } from "../api/schemas";
import { CustomersScreen } from "./CustomersScreen";

export function customer(
  partial: Partial<Customer> & { id: string; nom: string },
): Customer {
  return {
    telephone: null,
    quartier: null,
    adresse: null,
    observations: null,
    actif: true,
    dette: 0,
    ventes: 0,
    createdAt: "2026-12-02T09:00:00.000Z",
    ...partial,
  };
}

const diallo = customer({
  id: "s1",
  nom: "Grossiste Diallo",
  telephone: "622 00 00 00",
  quartier: "Madina",
  dette: 100000,
  ventes: 2,
});
const camara = customer({ id: "s2", nom: "Camara et fils" });

function setup(searchParams = "", items: Customer[] = [diallo, camara]) {
  const api = stubApi({
    "GET /api/customers": () => pageOf(items, { page: 1, total: items.length }),
    "GET /api/customers/summary": { totalDette: 140000, avecDette: 2 },
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams}>
      <CustomersScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");
const listCalls = (calls: { url: string }[]) =>
  calls
    .filter((c) => /^\/api\/customers(\?|$)/.test(c.url))
    .map((c) => new URL(c.url, "http://x"));

describe("CustomersScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("montre le total dû à tous les clients", async () => {
    setup();

    expect(plain((await screen.findByText(/140\s000/)).textContent)).toBe("140 000 GNF");
    expect(screen.getByText("2 clients doivent de l'argent")).toBeInTheDocument();
  });

  it("liste les clients : téléphone, quartier, et ce qu'on doit ou « À jour »", async () => {
    setup();

    const row = (await screen.findByText("Grossiste Diallo")).closest("a") as HTMLElement;
    expect(row).toHaveAttribute("href", "/clients/fiche?id=s1");
    expect(within(row).getByText("+224 622 00 00 00 · Madina")).toBeInTheDocument();
    expect(plain(within(row).getByText(/100\s000/).textContent)).toBe("100 000 GNF");

    const clean = screen.getByText("Camara et fils").closest("a") as HTMLElement;
    expect(within(clean).getByText("Pas de coordonnées")).toBeInTheDocument();
    expect(within(clean).getByText("À jour")).toBeInTheDocument();
  });

  it("un client désactivé le dit", async () => {
    setup("", [customer({ id: "s3", nom: "Ancien", actif: false })]);

    const row = (await screen.findByText("Ancien")).closest("a") as HTMLElement;
    expect(within(row).getByText("Désactivé")).toBeInTheDocument();
  });

  it("interroge l'API : les actifs, plus grosse dette d'abord, 20 par page", async () => {
    const { calls } = setup();
    await screen.findByText("Grossiste Diallo");

    expect(Object.fromEntries(listCalls(calls)[0]?.searchParams ?? [])).toEqual({
      actif: "true",
      sortBy: "dette",
      sortOrder: "desc",
      page: "1",
      limit: "20",
    });
  });

  it("recherche, dette et tri de l'adresse partent vers l'API", async () => {
    const { calls } = setup("?q=diallo&dette=avec&tri=dette-desc");
    await screen.findByText("Grossiste Diallo");

    await waitFor(() => {
      const last = listCalls(calls).at(-1);
      expect(Object.fromEntries(last?.searchParams ?? [])).toMatchObject({
        search: "diallo",
        avecDette: "true",
        sortBy: "dette",
        sortOrder: "desc",
      });
    });
  });

  it("« Désactivés » demande les fiches désactivées", async () => {
    const { calls } = setup("?statut=desactives");
    await screen.findByText("Grossiste Diallo");

    await waitFor(() =>
      expect(listCalls(calls).at(-1)?.searchParams.get("actif")).toBe("false"),
    );
  });

  it("le filtre propose « Avec dette », « Actifs » et « Désactivés »", async () => {
    setup();
    await screen.findByText("Grossiste Diallo");

    await userEvent.click(screen.getByRole("button", { name: /Filtres/ }));

    const dialog = await screen.findByRole("dialog");
    for (const name of ["Avec dette", "Actifs", "Désactivés"]) {
      expect(within(dialog).getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("le bouton « + » ouvre le formulaire dans une fenêtre", async () => {
    setup();

    await userEvent.click(await screen.findByRole("button", { name: "Nouveau client" }));

    const dialog = screen.getByRole("dialog", { name: "Nouveau client" });
    expect(within(dialog).getByRole("textbox", { name: /Nom/ })).toBeInTheDocument();
  });

  it("aucun client : message simple", async () => {
    setup("", []);

    expect(await screen.findByText("Aucun client pour le moment.")).toBeInTheDocument();
  });
});
