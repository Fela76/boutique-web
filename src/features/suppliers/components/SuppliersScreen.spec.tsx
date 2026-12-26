import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import type { Supplier } from "../api/schemas";
import { SuppliersScreen } from "./SuppliersScreen";

export function supplier(
  partial: Partial<Supplier> & { id: string; nom: string },
): Supplier {
  return {
    contact: null,
    telephone: null,
    quartier: null,
    adresse: null,
    email: null,
    actif: true,
    dette: 0,
    achats: 0,
    createdAt: "2026-12-02T09:00:00.000Z",
    ...partial,
  };
}

const diallo = supplier({
  id: "s1",
  nom: "Grossiste Diallo",
  contact: "Mamadou",
  telephone: "622 00 00 00",
  quartier: "Madina",
  dette: 100000,
  achats: 2,
});
const camara = supplier({ id: "s2", nom: "Camara et fils" });

function setup(searchParams = "", items: Supplier[] = [diallo, camara]) {
  const api = stubApi({
    "GET /api/suppliers": () => pageOf(items, { page: 1, total: items.length }),
    "GET /api/suppliers/summary": { totalDette: 140000, avecDette: 2 },
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams}>
      <SuppliersScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");
const listCalls = (calls: { url: string }[]) =>
  calls
    .filter((c) => /^\/api\/suppliers(\?|$)/.test(c.url))
    .map((c) => new URL(c.url, "http://x"));

describe("SuppliersScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("liste les fournisseurs : contact, téléphone, quartier, et ce qu'on doit ou « À jour »", async () => {
    setup();

    const row = (await screen.findByText("Grossiste Diallo")).closest("a") as HTMLElement;
    expect(row).toHaveAttribute("href", "/fournisseurs/fiche?id=s1");
    expect(
      within(row).getByText("Mamadou · +224 622 00 00 00 · Madina"),
    ).toBeInTheDocument();
    expect(plain(within(row).getByText(/100\s000/).textContent)).toBe("100 000 GNF");

    const clean = screen.getByText("Camara et fils").closest("a") as HTMLElement;
    expect(within(clean).getByText("Pas de coordonnées")).toBeInTheDocument();
    expect(within(clean).getByText("À jour")).toBeInTheDocument();
  });

  it("un fournisseur désactivé le dit", async () => {
    setup("", [supplier({ id: "s3", nom: "Ancien", actif: false })]);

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

    await userEvent.click(
      await screen.findByRole("button", { name: "Nouveau fournisseur" }),
    );

    const dialog = screen.getByRole("dialog", { name: "Nouveau fournisseur" });
    expect(
      within(dialog).getAllByRole("textbox", { name: /Nom/ })[0],
    ).toBeInTheDocument();
  });

  it("aucun fournisseur : message simple", async () => {
    setup("", []);

    expect(
      await screen.findByText("Aucun fournisseur pour le moment."),
    ).toBeInTheDocument();
  });
});
