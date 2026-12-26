import "fake-indexeddb/auto";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/offline/db";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Sale } from "../api/schemas";
import { CartProvider, useCart } from "../lib/cart-context";
import { SaleDetailScreen } from "./SaleDetailScreen";

const sale: Sale = {
  id: "s1",
  numero: "W-000012",
  statut: "VALIDEE",
  occurredAt: "2026-12-02T09:15:00.000Z",
  vendeur: "Aminata",
  client: { id: "c1", nom: "Mariam Camara" },
  lignes: [
    {
      productId: "p1",
      nom: "Savon Lux",
      libelle: "pièce",
      quantiteSaisie: 3,
      quantite: 3,
      prixUnitaire: 2_500,
      totalLigne: 7_500,
    },
  ],
  paiements: [{ moyen: "ESPECES", montant: 5_000 }],
  sousTotal: 7_500,
  remise: 0,
  total: 7_500,
  montantRegle: 5_000,
  monnaieRendue: 0,
  resteDu: 2_500,
  annulation: null,
};

const me = (permissions: string[]) => ({
  id: "u1",
  nom: "Admin",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions,
});

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}));

/** Montre le contenu du panier : la correction y remet les articles de la vente. */
function CartCount() {
  const { lines } = useCart();
  return (
    <p data-testid="panier">
      {lines
        .map((l) => `${l.nom}:${l.quantiteSaisie}:${String(l.prixUnitaire)}`)
        .join("|")}
    </p>
  );
}

function setup(
  data: Sale = sale,
  permissions = ["sales.read-own", "sales.cancel"],
  extra = {},
) {
  const api = stubApi({
    "GET /api/auth/me": me(permissions),
    "GET /api/sales/s1": data,
    "GET /api/boutique": { nom: "Chez Fodé", adresse: null, telephone: null },
    ...extra,
  });
  renderWithProviders(
    <CartProvider>
      <SaleDetailScreen id="s1" />
      <CartCount />
    </CartProvider>,
  );
  return api;
}

describe("SaleDetailScreen", () => {
  beforeEach(async () => {
    const db = getDb();
    await Promise.all(db.tables.map((table) => table.clear()));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("montre le numéro, le vendeur et le reçu définitif", async () => {
    setup();

    expect(await screen.findByRole("heading", { name: "W-000012" })).toBeInTheDocument();
    expect(await screen.findByText("Reçu W-000012")).toBeInTheDocument();
    expect(screen.getByText(/Savon Lux \(pièce\)/)).toBeInTheDocument();
  });

  it("trace le remboursement sur la vente : remboursé, reste à payer", async () => {
    setup({
      ...sale,
      rembourse: 1_000,
      resteActuel: 1_500,
      remboursements: [
        { le: "2026-12-05T10:00:00.000Z", montant: 1_000, moyen: "ORANGE_MONEY" },
      ],
    });

    expect((await screen.findAllByText(/Remboursé le/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Reste à payer").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/1\s500\s*GNF/).length).toBeGreaterThan(0);
  });

  it("une vente entièrement remboursée est dite soldée", async () => {
    setup({
      ...sale,
      rembourse: 2_500,
      resteActuel: 0,
      remboursements: [
        { le: "2026-12-05T10:00:00.000Z", montant: 2_500, moyen: "ESPECES" },
      ],
    });

    expect((await screen.findAllByText("Soldée")).length).toBeGreaterThan(0);
  });

  it("l'admin annule avec un motif ; la vente se relit annulée", async () => {
    let cancelled = false;
    const cancelledSale: Sale = {
      ...sale,
      statut: "ANNULEE",
      annulation: {
        le: "2026-12-02T10:00:00.000Z",
        motif: "Mauvais article",
        par: "Admin",
      },
    };
    const { calls } = setup(sale, ["sales.read-own", "sales.cancel"], {
      "GET /api/sales/s1": () => (cancelled ? cancelledSale : sale),
      "POST /api/sales/s1/cancel": () => {
        cancelled = true;
        return cancelledSale;
      },
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Annuler la vente" }),
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Motif *"), "Mauvais article");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Annuler la vente" }),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({
      motif: "Mauvais article",
    });
    expect(await screen.findByText(/Mauvais article/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Annuler la vente" }),
    ).not.toBeInTheDocument();
  });

  it("corriger : la vente est annulée puis ses articles reviennent dans le panier", async () => {
    const db = getDb();
    await db.units.put({ id: "u", nom: "pièce", decimale: false, actif: true });
    await db.products.put({
      id: sale.lignes[0]?.productId ?? "",
      nom: sale.lignes[0]?.nom ?? "",
      categoryId: null,
      unitId: "u",
      supplierId: null,
      prixVente: 2500,
      prixMin: null,
      seuilAlerte: 1,
      codeBarres: null,
      actif: true,
    });
    push.mockClear();
    const { calls } = setup(sale, ["sales.read-own", "sales.cancel"], {
      "POST /api/sales/s1/cancel": { ...sale, statut: "ANNULEE" },
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Corriger cette vente" }),
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Annuler et refaire la vente" }),
    );

    await waitFor(() => expect(push).toHaveBeenCalledWith("/vente"));
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ motif: "Correction" });
    const first = sale.lignes[0];
    expect(screen.getByTestId("panier")).toHaveTextContent(
      `${first?.nom ?? ""}:${String(first?.quantiteSaisie)}:${String(first?.prixUnitaire)}`,
    );
  });

  it("le motif est obligatoire : rien n'est envoyé sans lui", async () => {
    const { calls } = setup();

    await userEvent.click(
      await screen.findByRole("button", { name: "Annuler la vente" }),
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Annuler la vente" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Ce champ est obligatoire",
    );
    expect(calls.filter((c) => c.method === "POST")).toEqual([]);
  });

  it("une vente déjà annulée par ailleurs est dite telle quelle", async () => {
    setup(sale, ["sales.read-own", "sales.cancel"], {
      "POST /api/sales/s1/cancel": apiError(409, "SALE_ALREADY_CANCELLED", "Déjà."),
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Annuler la vente" }),
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Motif *"), "Erreur");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Annuler la vente" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("déjà annulée");
  });

  it("un vendeur n'a pas le bouton d'annulation", async () => {
    setup(sale, ["sales.read-own"]);

    await screen.findByRole("heading", { name: "W-000012" });
    expect(
      screen.queryByRole("button", { name: "Annuler la vente" }),
    ).not.toBeInTheDocument();
  });

  it("une vente annulée : bandeau avec le motif, plus de bouton", async () => {
    setup({
      ...sale,
      statut: "ANNULEE",
      annulation: {
        le: "2026-12-02T10:00:00.000Z",
        motif: "Erreur de saisie",
        par: "Admin",
      },
    });

    expect(await screen.findByText("Vente annulée.")).toBeInTheDocument();
    expect(screen.getByText(/Erreur de saisie/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Annuler la vente" }),
    ).not.toBeInTheDocument();
  });

  it("une vente pas encore envoyée se lit depuis l'appareil, en reçu provisoire", async () => {
    await getDb().sales.put({
      id: "s1",
      userId: "u1",
      occurredAt: "2026-12-02T09:15:00.000Z",
      customerId: null,
      customerNom: null,
      lignes: [],
      paiements: [{ moyen: "ESPECES", montant: 2_500 }],
      sousTotal: 2_500,
      remise: 0,
      total: 2_500,
      montantRegle: 2_500,
      monnaieRendue: 0,
      resteDu: 0,
    });
    setup(sale, ["sales.read-own"], {
      "GET /api/sales/s1": apiError(404, "NOT_FOUND", "Introuvable."),
    });

    expect(await screen.findByText(/En attente d'envoi/)).toBeInTheDocument();
    expect(await screen.findByText(/Reçu provisoire/)).toBeInTheDocument();
  });

  it("une vente inconnue : message clair", async () => {
    setup(sale, ["sales.read-own"], {
      "GET /api/sales/s1": apiError(404, "NOT_FOUND", "Introuvable."),
    });

    expect(await screen.findByText("Cette vente n'existe pas.")).toBeInTheDocument();
  });
});
