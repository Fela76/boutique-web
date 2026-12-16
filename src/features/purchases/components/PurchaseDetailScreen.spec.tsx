import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, pushAnswer, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { PurchaseDetail } from "../api/schemas";
import { PurchaseDetailScreen } from "./PurchaseDetailScreen";

const detail: PurchaseDetail = {
  id: "a1",
  numero: "ACH-0012",
  date: "2026-12-01",
  fournisseur: { id: "s1", nom: "Grossiste Diallo" },
  fournisseurLibre: null,
  totalMarchandise: 2_520_000,
  paye: 500_000,
  resteDu: 2_020_000,
  statutPaiement: "PARTIEL",
  statutReception: "PARTIEL",
  produits: 2,
  createdAt: "2026-12-01T09:00:00.000Z",
  notes: "Livraison de décembre",
  creePar: "Fodé",
  lignes: [
    {
      id: "l1",
      productId: "p1",
      nom: "Savon Lux",
      unite: "pièce",
      conditionnement: "Carton",
      nbConditionnements: 10,
      quantiteBaseParCond: 24,
      quantite: 240,
      quantiteRecue: 96,
      coutTotal: 2_520_000,
      coutUnitaire: 10_500,
    },
    {
      id: "l2",
      productId: "p2",
      nom: "Riz en vrac",
      unite: "kg",
      conditionnement: null,
      nbConditionnements: 42.5,
      quantiteBaseParCond: 1,
      quantite: 42.5,
      quantiteRecue: 0,
      coutTotal: 0,
      coutUnitaire: 0,
    },
  ],
  receptions: [],
  paiements: [
    {
      id: "y1",
      montant: 500_000,
      moyen: "ORANGE_MONEY",
      occurredAt: "2026-12-01T09:05:00.000Z",
    },
  ],
};

function setup(data: PurchaseDetail = detail) {
  stubApi({ "GET /api/purchases/a1": data });
  renderWithProviders(<PurchaseDetailScreen id="a1" />);
}

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("PurchaseDetailScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("montre le numéro, la date, le fournisseur et les états", async () => {
    setup();

    expect(await screen.findByRole("heading", { name: "ACH-0012" })).toBeInTheDocument();
    expect(screen.getByText("01/12/2026 · Grossiste Diallo")).toBeInTheDocument();
    expect(screen.getByText("Arrivé en partie")).toBeInTheDocument();
  });

  it("total, payé et reste dû", async () => {
    setup();

    const total = (await screen.findByText("Total de l'achat")).closest(
      "section",
    ) as HTMLElement;
    expect(plain(total.textContent)).toContain("2 520 000 GNF");
    expect(
      plain((screen.getByText("Reste à payer").parentElement as HTMLElement).textContent),
    ).toContain("2 020 000 GNF");
  });

  it("chaque ligne : ce qui a été saisi en conditionnement, le total en unités, le coût et le reçu", async () => {
    setup();

    const row = (await screen.findByText("Savon Lux")).closest("li") as HTMLElement;
    expect(
      within(row).getByText(/10 cartons × 252\s000 GNF · 1 carton = 24 pièces/),
    ).toBeInTheDocument();
    expect(within(row).getByText("Reçu 4 / 10")).toBeInTheDocument();
    expect(within(row).getByText("6 en attente")).toBeInTheDocument();
    expect(plain(within(row).getByText(/2\s520\s000/).textContent)).toBe("2 520 000 GNF");

    const base = screen.getByText("Riz en vrac").closest("li") as HTMLElement;
    expect(within(base).getByText(/42,5 kg × 0 GNF/)).toBeInTheDocument();
  });

  it("les paiements : moyen, date et montant", async () => {
    setup();

    const row = (await screen.findByText(/Orange Money/)).closest("li") as HTMLElement;
    expect(within(row).getByText(/01\/12\/2026/)).toBeInTheDocument();
    expect(plain(within(row).getByText(/500\s000/).textContent)).toBe("500 000 GNF");
  });

  it("un achat pas encore entièrement reçu propose « Réceptionner »", async () => {
    setup();

    expect(await screen.findByRole("link", { name: "J'ai reçu" })).toHaveAttribute(
      "href",
      "/achats/fiche/receptionner?id=a1",
    );
  });

  it("un achat entièrement reçu n'a plus de bouton « Réceptionner »", async () => {
    setup({ ...detail, statutReception: "RECU" });

    await screen.findByRole("heading", { name: "ACH-0012" });
    expect(screen.queryByRole("link", { name: "J'ai reçu" })).not.toBeInTheDocument();
  });

  it("les réceptions : date, frais, ce qui est arrivé et son coût de revient", async () => {
    setup({
      ...detail,
      receptions: [
        {
          id: "r1",
          date: "2026-12-02",
          frais: 14_400,
          lignes: [
            {
              productId: "p1",
              nom: "Savon Lux",
              quantite: 144,
              datePeremption: "2027-03-31",
              coutRevientUnitaire: 10_600,
            },
          ],
        },
      ],
    });

    const reception = (await screen.findByText("02/12/2026")).closest(
      "li",
    ) as HTMLElement;
    expect(plain(within(reception).getByText(/Transport et frais/).textContent)).toBe(
      "Transport et frais 14 400 GNF",
    );
    expect(within(reception).getByText(/Savon Lux · 144/)).toBeInTheDocument();
    expect(plain(within(reception).getByText(/10\s600/).textContent)).toBe(
      "10 600 GNF / unité",
    );
  });

  it("paye un achat : montant, moyen, puis le reste dû diminue", async () => {
    const after = {
      ...detail,
      paye: 1_000_000,
      resteDu: 1_520_000,
      statutPaiement: "PARTIEL" as const,
    };
    // Comme le vrai serveur : une fois payé, l'achat se relit avec son nouveau reste dû.
    let paid = false;
    const { calls } = (() => {
      const api = stubApi({
        "GET /api/purchases/a1": () => (paid ? after : detail),
        "POST /api/sync/push": pushAnswer(undefined, () => {
          paid = true;
        }),
      });
      renderWithProviders(<PurchaseDetailScreen id="a1" />);
      return api;
    })();

    await userEvent.click(await screen.findByRole("button", { name: "Payer" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Montant"), "500000");
    await userEvent.click(within(dialog).getByRole("radio", { name: "MTN MoMo" }));
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Enregistrer le paiement" }),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({
      operations: [
        {
          type: "purchase.payment",
          entityId: "a1",
          payload: { montant: 500_000, moyen: "MTN_MOMO" },
        },
      ],
    });
    expect(
      plain((screen.getByText("Reste à payer").parentElement as HTMLElement).textContent),
    ).toContain("1 520 000 GNF");
  });

  it("le serveur refuse un dépassement : le reste dû exact est annoncé", async () => {
    stubApi({
      "GET /api/purchases/a1": detail,
      "POST /api/sync/push": pushAnswer({
        code: "PAYMENT_EXCEEDS_DEBT",
        erreur: "Ce paiement dépasse le reste dû : il reste 2 020 000 GNF à payer.",
      }),
    });
    renderWithProviders(<PurchaseDetailScreen id="a1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Payer" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Montant"), "2000000");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Enregistrer le paiement" }),
    );

    expect(
      (await within(dialog).findByRole("alert")).textContent?.replace(/\s/g, " "),
    ).toContain("2 020 000 GNF");
  });

  it("un achat soldé n'a pas de bouton « Payer »", async () => {
    setup({ ...detail, paye: 2_520_000, resteDu: 0, statutPaiement: "PAYE" });

    await screen.findByRole("heading", { name: "ACH-0012" });
    expect(screen.queryByRole("button", { name: "Payer" })).not.toBeInTheDocument();
  });

  it("les notes et l'auteur", async () => {
    setup();

    expect(await screen.findByText("Livraison de décembre")).toBeInTheDocument();
    expect(screen.getByText("Enregistré par Fodé")).toBeInTheDocument();
  });

  it("sans fiche fournisseur et pas soldé : le reste dû ne peut pas être suivi", async () => {
    setup({ ...detail, fournisseur: null, fournisseurLibre: "Marché de Madina" });

    expect(
      await screen.findByText(/le reste à payer ne peut pas être suivi/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Marché de Madina/)).toBeInTheDocument();
  });

  it("un achat soldé n'a ni reste dû alarmant ni paiement à afficher s'il n'y en a pas", async () => {
    setup({
      ...detail,
      paye: 2_520_000,
      resteDu: 0,
      statutPaiement: "PAYE",
      paiements: [],
    });

    expect(await screen.findByText("Payé")).toBeInTheDocument();
    expect(screen.queryByText("Paiements")).not.toBeInTheDocument();
  });

  it("un achat inconnu : message clair", async () => {
    stubApi({
      "GET /api/purchases/a1": apiError(404, "NOT_FOUND", "Achat introuvable."),
    });
    renderWithProviders(<PurchaseDetailScreen id="a1" />);

    expect(await screen.findByText("Cet achat n'existe pas.")).toBeInTheDocument();
  });
});
