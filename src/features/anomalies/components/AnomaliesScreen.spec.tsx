import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Anomaly } from "../api/schemas";
import { AnomaliesScreen } from "./AnomaliesScreen";

const anomaly: Anomaly = {
  id: "a1",
  type: "STOCK_NEGATIF",
  message: "Stock négatif après la vente : Savon Lux (-2).",
  entityType: "sale",
  entityId: "s1",
  resolu: false,
  resoluLe: null,
  createdAt: "2026-12-02T09:00:00.000Z",
  vente: {
    id: "s1",
    numero: "W-000007",
    statut: "VALIDEE",
    total: 30_000,
    vendeur: "Aminata",
    client: null,
    occurredAt: "2026-12-02T08:55:00.000Z",
  },
  produits: [{ productId: "p1", nom: "Savon Lux", stock: -2 }],
};

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

function setup(extra: Record<string, unknown> = {}, items: Anomaly[] = [anomaly]) {
  const api = stubApi({
    "GET /api/anomalies": () => pageOf(items, { page: 1, total: items.length }),
    ...extra,
  });
  renderWithProviders(<AnomaliesScreen />);
  return api;
}

describe("AnomaliesScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("montre la vente, la raison et le stock actuel des produits", async () => {
    setup();

    const card = (await screen.findByRole("link", { name: "W-000007" })).closest(
      "div[class*='flex-col']",
    ) as HTMLElement;
    expect(
      screen.getByText("Stock négatif après la vente : Savon Lux (-2)."),
    ).toBeInTheDocument();
    expect(screen.getByText("Savon Lux : stock actuel -2")).toBeInTheDocument();
    expect(plain(card.textContent)).toContain("30 000 GNF");
    expect(screen.getByRole("link", { name: "W-000007" })).toHaveAttribute(
      "href",
      "/ventes/detail?id=s1",
    );
  });

  it("demande d'abord les ventes à vérifier, puis les traitées sur l'autre onglet", async () => {
    const { calls } = setup();
    await screen.findByText("W-000007");

    expect(
      new URL(
        calls.find((c) => c.url.startsWith("/api/anomalies"))?.url ?? "",
        "http://x",
      ).searchParams.get("resolu"),
    ).toBe("false");
    await userEvent.click(screen.getByRole("radio", { name: "Traitées" }));

    await waitFor(() =>
      expect(
        calls.some(
          (c) => new URL(c.url, "http://x").searchParams.get("resolu") === "true",
        ),
      ).toBe(true),
    );
  });

  it("rien à vérifier : message rassurant", async () => {
    setup({}, []);

    expect(
      await screen.findByText("Rien à vérifier : tout est en ordre."),
    ).toBeInTheDocument();
  });

  it("« Marquer comme vérifiée » envoie ACCEPTER", async () => {
    const { calls } = setup({
      "POST /api/anomalies/a1/resolve": { ...anomaly, resolu: true },
    });

    await userEvent.click(await screen.findByRole("button", { name: "Traiter" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Marquer comme vérifiée" }),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ action: "ACCEPTER" });
  });

  it("recompter un produit envoie la quantité comptée", async () => {
    const { calls } = setup({
      "POST /api/anomalies/a1/resolve": { ...anomaly, resolu: true },
    });

    await userEvent.click(await screen.findByRole("button", { name: "Traiter" }));
    const dialog = await screen.findByRole("dialog");
    const button = within(dialog).getByRole("button", {
      name: "Corriger le stock de Savon Lux",
    });
    expect(button).toBeDisabled();
    await userEvent.type(
      within(dialog).getByLabelText(/Savon Lux : quantité comptée/),
      "12,5",
    );
    await userEvent.click(button);

    await waitFor(() =>
      expect(calls.find((c) => c.method === "POST")?.body).toEqual({
        action: "CORRIGER_STOCK",
        productId: "p1",
        quantiteComptee: 12.5,
      }),
    );
  });

  it("annuler la vente envoie ANNULER_VENTE ; pas proposé pour une vente déjà annulée", async () => {
    const { calls } = setup({
      "POST /api/anomalies/a1/resolve": { ...anomaly, resolu: true },
    });

    await userEvent.click(await screen.findByRole("button", { name: "Traiter" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Annuler la vente" }),
    );

    await waitFor(() =>
      expect(calls.find((c) => c.method === "POST")?.body).toEqual({
        action: "ANNULER_VENTE",
      }),
    );
  });

  it("une vente déjà annulée ne propose pas de l'annuler", async () => {
    setup({}, [
      {
        ...anomaly,
        vente: anomaly.vente === null ? null : { ...anomaly.vente, statut: "ANNULEE" },
      },
    ]);

    await userEvent.click(await screen.findByRole("button", { name: "Traiter" }));
    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).queryByRole("button", { name: "Annuler la vente" }),
    ).not.toBeInTheDocument();
  });

  it("une anomalie déjà traitée ailleurs est dite telle quelle", async () => {
    setup({
      "POST /api/anomalies/a1/resolve": apiError(
        409,
        "ANOMALY_ALREADY_RESOLVED",
        "Déjà.",
      ),
    });

    await userEvent.click(await screen.findByRole("button", { name: "Traiter" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Marquer comme vérifiée" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("déjà traitée");
  });

  it("une erreur de chargement propose de réessayer", async () => {
    setup({ "GET /api/anomalies": apiError(500, "INTERNAL", "Erreur") });

    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de charger");
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});
