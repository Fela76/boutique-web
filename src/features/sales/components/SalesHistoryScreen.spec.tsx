import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { SaleListItem } from "../api/schemas";
import { SalesHistoryScreen } from "./SalesHistoryScreen";

const sale = (
  partial: Partial<SaleListItem> & { id: string; numero: string },
): SaleListItem => ({
  statut: "VALIDEE",
  occurredAt: "2026-12-02T09:15:00.000Z",
  vendeur: "Aminata",
  client: null,
  articles: 1,
  total: 7_500,
  montantRegle: 7_500,
  resteDu: 0,
  ...partial,
});

const items = [
  sale({ id: "s1", numero: "W-000003", occurredAt: "2026-12-02T14:00:00.000Z" }),
  sale({
    id: "s2",
    numero: "W-000002",
    occurredAt: "2026-12-02T09:00:00.000Z",
    client: "Mariam",
    total: 10_000,
    resteDu: 6_000,
  }),
  sale({
    id: "s3",
    numero: "W-000001",
    occurredAt: "2026-12-01T09:00:00.000Z",
    statut: "ANNULEE",
  }),
];

const me = (permissions: string[]) => ({
  id: "u1",
  nom: "Admin",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions,
});

const ADMIN = ["sales.read-own", "sales.read-all", "sales.export"];
const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

function setup(searchParams = "", permissions = ADMIN) {
  const api = stubApi({
    "GET /api/auth/me": me(permissions),
    "GET /api/users": () => pageOf([{ id: "u2", nom: "Fodé" }], { page: 1, total: 1 }),
    "GET /api/sales": () => pageOf(items, { page: 1, total: 412 }),
    "GET /api/sales/summary": {
      nombre: 410,
      total: 3_000_000,
      encaisse: 2_500_000,
      credit: 500_000,
      remises: 20_000,
    },
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams} hasMemory>
      <SalesHistoryScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const listCalls = (calls: { url: string }[]) =>
  calls
    .filter((c) => /^\/api\/sales(\?|$)/.test(c.url))
    .map((c) => new URL(c.url, "http://x"));

describe("SalesHistoryScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("le résumé de la période : nombre, total, encaissé, crédit, remises", async () => {
    setup();

    expect(await screen.findByText("412 ventes")).toBeInTheDocument();
    const card = screen.getByText("Total vendu").closest("section") as HTMLElement;
    expect(
      plain(within(card).getByText("Total vendu").nextSibling?.textContent ?? ""),
    ).toBe("3 000 000 GNF");
    expect(plain(within(card).getByText("Encaissé").nextSibling?.textContent ?? "")).toBe(
      "2 500 000 GNF",
    );
    expect(plain(within(card).getByText("À crédit").nextSibling?.textContent ?? "")).toBe(
      "500 000 GNF",
    );
    expect(
      plain(within(card).getByText("Remises accordées").nextSibling?.textContent ?? ""),
    ).toBe("20 000 GNF");
  });

  it("la liste est groupée par jour, avec « 3 sur 412 »", async () => {
    setup();

    await screen.findByText("W-000003");
    expect(screen.getAllByText(/^\d{2}\/\d{2}\/\d{4}$/)).toHaveLength(2);
    expect(screen.getAllByText(/3 sur 412/).length).toBeGreaterThan(0);
    const credit = screen.getByText("W-000002").closest("a") as HTMLElement;
    expect(plain(within(credit).getByText(/Reste/).textContent)).toBe("Reste 6 000 GNF");
    expect(
      within(screen.getByText("W-000001").closest("a") as HTMLElement).getByText(
        "Annulée",
      ),
    ).toBeInTheDocument();
  });

  it("par défaut : aujourd'hui, du plus récent au plus ancien", async () => {
    const { calls } = setup();
    await screen.findByText("W-000003");

    const params = Object.fromEntries(listCalls(calls)[0]?.searchParams ?? []);
    expect(params).toMatchObject({
      sortBy: "date",
      sortOrder: "desc",
      page: "1",
      limit: "20",
    });
    expect(params.from).toMatch(/T00:00:00\.000Z$/);
  });

  it("choisir « Personnalisée » demande deux dates qui partent vers l'API", async () => {
    const { calls } = setup("?periode=perso&du=2026-11-01&au=2026-11-30");
    await screen.findByText("W-000003");

    expect(screen.getByLabelText("Du")).toHaveValue("2026-11-01");
    expect(screen.getByLabelText("Au")).toHaveValue("2026-11-30");
    await waitFor(() => {
      const last = listCalls(calls).at(-1);
      expect(last?.searchParams.get("from")).toBe("2026-11-01T00:00:00.000Z");
      expect(last?.searchParams.get("to")).toBe("2026-11-30T23:59:59.999Z");
    });
  });

  it("changer de période relance la liste", async () => {
    const { calls } = setup();
    await screen.findByText("W-000003");

    await userEvent.click(screen.getByRole("radio", { name: "Cette année" }));

    await waitFor(() => {
      const last = listCalls(calls).at(-1);
      expect(last?.searchParams.get("from")).toMatch(/-01-01T00:00:00\.000Z$/);
    });
  });

  it("recherche, filtres, tranche de montant, vendeur et tri partent vers l'API", async () => {
    const { calls } = setup(
      "?q=mariam&statut=VALIDEE&type=CREDIT&moyen=ORANGE_MONEY&montant=moyen&vendeur=u2&tri=total-asc",
    );
    await screen.findByText("W-000003");

    await waitFor(() => {
      const last = listCalls(calls).at(-1);
      expect(Object.fromEntries(last?.searchParams ?? [])).toMatchObject({
        search: "mariam",
        statut: "VALIDEE",
        type: "CREDIT",
        moyen: "ORANGE_MONEY",
        minTotal: "10000",
        maxTotal: "50000",
        vendeurId: "u2",
        sortBy: "total",
        sortOrder: "asc",
      });
    });
  });

  it("le filtre propose statut, type, moyen, montant et vendeur", async () => {
    setup();
    await screen.findByText("W-000003");

    await userEvent.click(screen.getByRole("button", { name: /Filtres/ }));

    const dialog = await screen.findByRole("dialog");
    for (const name of [
      "Validées",
      "À crédit",
      "Orange Money",
      "Plus de 50 000 GNF",
      "Fodé",
    ]) {
      expect(await within(dialog).findByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("l'admin exporte la liste filtrée en PDF ou Excel (liens de téléchargement)", async () => {
    setup("?statut=ANNULEE&q=mariam");

    const pdf = await screen.findByRole("link", { name: "Exporter en PDF" });
    const url = new URL(pdf.getAttribute("href") ?? "", "http://x");
    expect(url.pathname).toBe("/api/sales/export");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      format: "pdf",
      statut: "ANNULEE",
      search: "mariam",
    });
    expect(pdf).toHaveAttribute("download", "ventes.pdf");
    expect(
      new URL(
        screen.getByRole("link", { name: "Exporter en Excel" }).getAttribute("href") ??
          "",
        "http://x",
      ).searchParams.get("format"),
    ).toBe("xlsx");
  });

  it("sans droit d'export : pas de boutons d'export", async () => {
    setup("", ["sales.read-own"]);

    await screen.findByText("W-000003");
    expect(screen.queryByRole("link", { name: /Exporter/ })).not.toBeInTheDocument();
  });

  it("aucune vente : message simple", async () => {
    stubApi({
      "GET /api/auth/me": me(ADMIN),
      "GET /api/users": () => pageOf([], { page: 1, total: 0 }),
      "GET /api/sales": () => pageOf([], { page: 1, total: 0 }),
      "GET /api/sales/summary": {
        nombre: 0,
        total: 0,
        encaisse: 0,
        credit: 0,
        remises: 0,
      },
    });
    renderWithProviders(
      <NuqsTestingAdapter>
        <SalesHistoryScreen />
      </NuqsTestingAdapter>,
    );

    expect(
      await screen.findByText("Aucune vente sur cette période."),
    ).toBeInTheDocument();
  });
});
