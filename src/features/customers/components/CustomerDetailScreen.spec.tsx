import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { CustomerDetail } from "../api/schemas";
import { CustomerDetailScreen } from "./CustomerDetailScreen";

const detail: CustomerDetail = {
  id: "c1",
  nom: "Mariam Camara",
  telephone: "622 11 22 33",
  quartier: "Madina",
  adresse: null,
  observations: "Paie le vendredi",
  actif: true,
  dette: 15_000,
  ventes: 2,
  createdAt: "2026-12-01T09:00:00.000Z",
  ventesRecentes: [
    {
      id: "s1",
      numero: "W-000012",
      statut: "VALIDEE",
      total: 20_000,
      resteDu: 15_000,
      occurredAt: "2026-12-02T09:05:00.000Z",
    },
    {
      id: "s2",
      numero: "W-000009",
      statut: "ANNULEE",
      total: 4_000,
      resteDu: 0,
      occurredAt: "2026-12-01T15:00:00.000Z",
    },
  ],
  paiements: [
    {
      id: "p1",
      montant: 5_000,
      moyen: "ORANGE_MONEY",
      reference: null,
      occurredAt: "2026-12-02T10:00:00.000Z",
    },
  ],
};

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

function setup(data: CustomerDetail = detail, extra: Record<string, unknown> = {}) {
  const api = stubApi({ "GET /api/customers/c1": data, ...extra });
  renderWithProviders(<CustomerDetailScreen id="c1" />);
  return api;
}

describe("CustomerDetailScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("coordonnées, observations et ce qu'il doit", async () => {
    setup();

    expect(
      await screen.findByRole("heading", { name: "Mariam Camara" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+224 622 11 22 33" })).toHaveAttribute(
      "href",
      "tel:622112233",
    );
    expect(screen.getByText("Madina")).toBeInTheDocument();
    expect(screen.getByText("Paie le vendredi")).toBeInTheDocument();
    expect(
      plain(screen.getByText("Reste à payer").parentElement?.textContent ?? ""),
    ).toContain("15 000 GNF");
  });

  it("l'historique : ventes (annulée signalée, reste dû) et remboursements", async () => {
    setup();

    const sale = (await screen.findByText("Vente W-000012")).closest("li") as HTMLElement;
    expect(plain(within(sale).getByText(/15\s000/).textContent)).toBe("+15 000");
    const cancelled = screen.getByText("Vente W-000009").closest("li") as HTMLElement;
    expect(within(cancelled).getByText(/Annulée/)).toBeInTheDocument();
    const refund = screen
      .getByText("Remboursement · Orange Money")
      .closest("li") as HTMLElement;
    expect(plain(within(refund).getByText(/5\s000/).textContent)).toBe("−5 000");
  });

  it("rembourse : montant, moyen, puis la dette baisse et un reçu s'affiche", async () => {
    let paid = false;
    const after = { ...detail, dette: 10_000 };
    const { calls } = setup(detail, {
      "GET /api/customers/c1": () => (paid ? after : detail),
      "POST /api/customers/c1/payments": () => {
        paid = true;
        return {
          client: after,
          paiement: {
            id: "p9",
            montant: 5_000,
            moyen: "ESPECES",
            reference: null,
            occurredAt: "2026-12-02T11:00:00.000Z",
          },
        };
      },
    });

    await userEvent.click(await screen.findByRole("button", { name: "Remboursement" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Montant"), "5000");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Enregistrer le remboursement" }),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const post = calls.find((c) => c.method === "POST");
    expect(post?.body).toMatchObject({ montant: 5_000, moyen: "ESPECES" });
    expect((post?.body as { id: string }).id).toMatch(/^[0-9a-f-]{36}$/);
    const receipt = await screen.findByText("Reçu de remboursement");
    expect(receipt).toBeInTheDocument();
    const rest = screen.getByText("Reste dû").parentElement as HTMLElement;
    expect(plain(rest.textContent)).toContain("10 000 GNF");
  });

  it("un remboursement au-dessus de la dette est refusé avec le montant exact", async () => {
    setup(detail, {
      "POST /api/customers/c1/payments": apiError(422, "PAYMENT_EXCEEDS_DEBT", "Trop.", {
        resteDu: 15_000,
      }),
    });

    await userEvent.click(await screen.findByRole("button", { name: "Remboursement" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Montant"), "15000");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Enregistrer le remboursement" }),
    );

    expect(
      (await within(dialog).findByRole("alert")).textContent?.replace(/\s/g, " "),
    ).toContain("15 000 GNF");
  });

  it("sans dette : pas de bouton de remboursement, « À jour »", async () => {
    setup({ ...detail, dette: 0 });

    await screen.findByRole("heading", { name: "Mariam Camara" });
    expect(
      screen.queryByRole("button", { name: "Remboursement" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText("À jour").length).toBeGreaterThan(0);
  });

  it("« Modifier » ouvre la fiche dans une fenêtre, comme l'ajout", async () => {
    setup();

    await userEvent.click(await screen.findByRole("button", { name: "Modifier" }));

    const dialog = await screen.findByRole("dialog", { name: "Modifier le client" });
    expect(within(dialog).getByDisplayValue("Mariam Camara")).toBeInTheDocument();
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Fermer la fenêtre" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("désactiver un client envoie actif: false", async () => {
    const { calls } = setup(detail, {
      "PATCH /api/customers/c1": { ...detail, actif: false },
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Désactiver ce client" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Oui, désactiver" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ actif: false }),
    );
  });

  it("un client inconnu : message clair", async () => {
    stubApi({ "GET /api/customers/c1": apiError(404, "NOT_FOUND", "Introuvable.") });
    renderWithProviders(<CustomerDetailScreen id="c1" />);

    expect(await screen.findByText("Ce client n'existe pas.")).toBeInTheDocument();
  });
});
