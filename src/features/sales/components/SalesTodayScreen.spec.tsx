import "fake-indexeddb/auto";
import { screen, waitFor, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CATALOG_SYNCED_AT } from "@/lib/offline/catalog-sync";
import { getDb } from "@/lib/offline/db";
import { resetCatalogIndex } from "@/lib/offline/local-catalog";
import { pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { SaleListItem } from "../api/schemas";
import { SalesTodayScreen } from "./SalesTodayScreen";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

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
  sale({
    id: "s1",
    numero: "W-000002",
    client: "Mariam Camara",
    total: 10_000,
    montantRegle: 4_000,
    resteDu: 6_000,
  }),
  sale({ id: "s2", numero: "W-000001", statut: "ANNULEE" }),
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

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

function setup(searchParams = "", permissions = ["sales.read-own", "sales.read-all"]) {
  const api = stubApi({
    "GET /api/auth/me": me(permissions),
    "GET /api/sales": () => pageOf(items, { page: 1, total: items.length }),
    "GET /api/sales/summary": {
      nombre: 1,
      total: 10_000,
      encaisse: 4_000,
      credit: 6_000,
      remises: 0,
    },
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams}>
      <SalesTodayScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const listCalls = (calls: { url: string }[]) =>
  calls
    .filter((c) => /^\/api\/sales(\?|$)/.test(c.url))
    .map((c) => new URL(c.url, "http://x"));

describe("SalesTodayScreen", () => {
  beforeEach(async () => {
    push.mockReset();
    const db = getDb();
    await Promise.all(db.tables.map((table) => table.clear()));
    resetCatalogIndex();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("l'admin voit « Ventes du jour », le vendeur « Mes ventes »", async () => {
    setup();
    expect(
      await screen.findByRole("heading", { name: "Ventes du jour" }),
    ).toBeInTheDocument();
  });

  it("le vendeur voit « Mes ventes »", async () => {
    setup("", ["sales.read-own"]);
    expect(
      await screen.findByRole("heading", { name: "Mes ventes" }),
    ).toBeInTheDocument();
  });

  it("le total du jour (hors annulées) et le détail encaissé / crédit", async () => {
    setup();

    const card = (await screen.findByText("Total du jour")).parentElement as HTMLElement;
    expect(plain(card.textContent)).toContain("10 000 GNF");
    expect(plain(card.textContent)).toContain("dont 6 000 GNF à crédit");
  });

  it("liste les ventes : numéro, client, reste dû, et « Annulée » pour une vente annulée", async () => {
    setup();

    const row = (await screen.findByText("W-000002")).closest("a") as HTMLElement;
    expect(row).toHaveAttribute("href", "/ventes/detail?id=s1");
    expect(within(row).getByText(/Mariam Camara/)).toBeInTheDocument();
    expect(plain(within(row).getByText(/Reste/).textContent)).toBe("Reste 6 000 GNF");
    const cancelled = screen.getByText("W-000001").closest("a") as HTMLElement;
    expect(within(cancelled).getByText("Annulée")).toBeInTheDocument();
  });

  it("interroge l'API pour la journée en cours, 20 par page", async () => {
    const { calls } = setup();
    await screen.findByText("W-000002");

    const params = Object.fromEntries(listCalls(calls)[0]?.searchParams ?? []);
    expect(params.from).toMatch(/T00:00:00\.000Z$/);
    expect(params.to).toMatch(/T23:59:59\.999Z$/);
    expect(params).toMatchObject({ page: "1", limit: "20" });
  });

  it("la recherche et le statut partent vers l'API", async () => {
    const { calls } = setup("?q=mariam&statut=ANNULEE");
    await screen.findByText("W-000002");

    await waitFor(() => {
      const last = listCalls(calls).at(-1);
      expect(Object.fromEntries(last?.searchParams ?? [])).toMatchObject({
        search: "mariam",
        statut: "ANNULEE",
      });
    });
  });

  it("un code-barres de produit filtre les ventes qui le contiennent", async () => {
    const db = getDb();
    await db.products.put({
      id: "p1",
      nom: "Savon Lux",
      categoryId: null,
      unitId: "u1",
      supplierId: null,
      prixVente: 2_500,
      seuilAlerte: 5,
      codeBarres: "6001234567890",
      actif: true,
    });
    await db.meta.put({ key: CATALOG_SYNCED_AT, value: "2026-12-02T08:00:00.000Z" });
    const { calls } = setup("?q=6001234567890");

    expect(await screen.findByText("Produit : Savon Lux")).toBeInTheDocument();
    await waitFor(() =>
      expect(listCalls(calls).at(-1)?.searchParams.get("productId")).toBe("p1"),
    );
  });

  it("le QR d'un reçu provisoire (identifiant) ouvre la vente", async () => {
    setup("?q=abcdef12-0000-4000-8000-000000000000");

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/ventes/detail?id=abcdef12-0000-4000-8000-000000000000",
      ),
    );
  });

  it("une vente faite sur l'appareil et pas encore envoyée apparaît « En attente d'envoi »", async () => {
    const db = getDb();
    await db.sales.put({
      id: "local-1",
      userId: "u1",
      occurredAt: new Date().toISOString(),
      customerId: null,
      customerNom: null,
      lignes: [],
      paiements: [],
      sousTotal: 2_500,
      remise: 0,
      total: 2_500,
      montantRegle: 2_500,
      monnaieRendue: 0,
      resteDu: 0,
    });
    await db.outbox.add({
      opId: "op1",
      type: "sale.create",
      entityId: "local-1",
      userId: "u1",
      deviceId: "d1",
      occurredAt: new Date().toISOString(),
      payload: {},
      status: "pending",
      attempts: 0,
      lastError: null,
    });
    setup();

    const pending = await screen.findByRole("list", { name: "En attente d'envoi" });
    expect(within(pending).getByRole("link")).toHaveAttribute(
      "href",
      "/ventes/detail?id=local-1",
    );
  });

  it("aucune vente : message simple", async () => {
    stubApi({
      "GET /api/auth/me": me(["sales.read-own"]),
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
        <SalesTodayScreen />
      </NuqsTestingAdapter>,
    );

    expect(await screen.findByText("Aucune vente aujourd'hui.")).toBeInTheDocument();
  });
});
