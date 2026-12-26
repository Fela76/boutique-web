import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi, pushAnswer } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Supplier } from "../api/schemas";
import { SupplierDetailScreen } from "./SupplierDetailScreen";

const diallo: Supplier = {
  id: "s1",
  nom: "Grossiste Diallo",
  contact: "Mamadou",
  telephone: "622 00 00 00",
  quartier: "Madina",
  adresse: "Route du Niger",
  email: "diallo@exemple.gn",
  actif: true,
  dette: 100000,
  achats: 2,
  createdAt: "2026-12-02T09:00:00.000Z",
};

function setup(detail: Supplier = diallo, extra: Record<string, unknown> = {}) {
  const api = stubApi({ "GET /api/suppliers/s1": detail, ...extra });
  renderWithProviders(<SupplierDetailScreen id="s1" />);
  return api;
}

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("SupplierDetailScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("montre les coordonnées, le téléphone cliquable et le reste à payer", async () => {
    setup();

    expect(
      await screen.findByRole("heading", { name: "Grossiste Diallo" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Mamadou")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+224 622 00 00 00" })).toHaveAttribute(
      "href",
      "tel:622000000",
    );
    expect(screen.getByText("Madina · Route du Niger")).toBeInTheDocument();
    expect(screen.getByText("diallo@exemple.gn")).toBeInTheDocument();
    expect(plain(screen.getByText(/100\s000/).textContent)).toBe("100 000 GNF");
  });

  it("sans dette : « À jour » ; les champs absents ne s'affichent pas", async () => {
    setup({
      ...diallo,
      dette: 0,
      achats: 0,
      contact: null,
      telephone: null,
      quartier: null,
      adresse: null,
      email: null,
    });

    expect(await screen.findByText("À jour")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^\d/ })).not.toBeInTheDocument();
  });

  it("paye le fournisseur : le paiement est réparti sur ses achats et la dette diminue", async () => {
    const { calls } = setup(diallo, {
      "POST /api/sync/push": pushAnswer(),
    });

    await userEvent.click(await screen.findByRole("button", { name: "Payer" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Montant"), "60000");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Enregistrer le paiement" }),
    );

    expect(await screen.findByText("Paiement enregistré.")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({
      operations: [
        {
          type: "supplier.payment",
          entityId: "s1",
          payload: { montant: 60_000, moyen: "ESPECES" },
        },
      ],
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("plus que la dette : refusé avant l'envoi", async () => {
    const { calls } = setup();

    await userEvent.click(await screen.findByRole("button", { name: "Payer" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Montant"), "100001");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Enregistrer le paiement" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "dépasse le reste dû",
    );
    expect(calls.filter((c) => c.method === "POST")).toEqual([]);
  });

  it("un fournisseur qu'on ne doit rien n'a pas de bouton « Payer »", async () => {
    setup({ ...diallo, dette: 0 });

    await screen.findByText("À jour");
    expect(screen.queryByRole("button", { name: "Payer" })).not.toBeInTheDocument();
  });

  it("le bouton crayon ouvre la modification dans une fenêtre", async () => {
    setup();

    await userEvent.click(await screen.findByRole("button", { name: "Modifier" }));

    const dialog = await screen.findByRole("dialog", { name: "Modifier le fournisseur" });
    expect(within(dialog).getByDisplayValue("Grossiste Diallo")).toBeInTheDocument();
  });

  it("désactive la fiche sans la supprimer", async () => {
    const { calls } = setup(diallo, {
      "PATCH /api/suppliers/s1": { ...diallo, actif: false },
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Désactiver ce fournisseur" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Oui, désactiver" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ actif: false }),
    );
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    expect(screen.getByText(/ne se supprime pas : désactivez-la/)).toBeInTheDocument();
  });

  it("une fiche désactivée se réactive", async () => {
    const { calls } = setup(
      { ...diallo, actif: false },
      { "PATCH /api/suppliers/s1": diallo },
    );

    expect(await screen.findByText("Désactivé")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Réactiver ce fournisseur" }),
    );

    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ actif: true }),
    );
  });

  it("une erreur au changement de statut est dite", async () => {
    setup(diallo, { "PATCH /api/suppliers/s1": apiError(500, "INTERNAL", "Erreur") });

    await userEvent.click(
      await screen.findByRole("button", { name: "Désactiver ce fournisseur" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Oui, désactiver" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible de changer le statut.",
    );
  });

  it("un fournisseur inconnu : message clair", async () => {
    stubApi({
      "GET /api/suppliers/s1": apiError(404, "NOT_FOUND", "Fournisseur introuvable."),
    });
    renderWithProviders(<SupplierDetailScreen id="s1" />);

    expect(await screen.findByText("Ce fournisseur n'existe pas.")).toBeInTheDocument();
  });
});
