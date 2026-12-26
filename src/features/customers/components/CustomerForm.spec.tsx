import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { Customer } from "../api/schemas";
import { CustomerForm } from "./CustomerForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const saved: Customer = {
  id: "s9",
  nom: "Marché de Madina",
  telephone: null,
  quartier: null,
  adresse: null,
  observations: null,
  actif: true,
  dette: 0,
  ventes: 0,
  createdAt: "2026-12-02T09:00:00.000Z",
};
const existing: Customer = {
  ...saved,
  id: "s1",
  nom: "Grossiste Diallo",
  telephone: "622 00 00 00",
};

function setup(extra: Record<string, unknown> = {}, customer?: Customer) {
  const api = stubApi({
    "GET /api/customers": () => pageOf([], { page: 1, total: 0 }),
    "POST /api/customers": saved,
    "PATCH /api/customers/s1": existing,
    ...extra,
  });
  renderWithProviders(<CustomerForm {...(customer !== undefined ? { customer } : {})} />);
  return api;
}

const writes = (calls: { method: string }[]) => calls.filter((c) => c.method !== "GET");

describe("CustomerForm", () => {
  beforeEach(() => push.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("crée une fiche avec le seul nom, puis ouvre sa fiche", async () => {
    const { calls } = setup();

    await userEvent.type(screen.getByLabelText("Nom *"), "Marché de Madina");
    await userEvent.click(screen.getByRole("button", { name: "Créer le client" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/clients/fiche?id=s9"));
    expect(writes(calls)[0]).toMatchObject({
      method: "POST",
      url: "/api/customers",
      body: {
        nom: "Marché de Madina",
        telephone: null,
        quartier: null,
        adresse: null,
        observations: null,
      },
    });
  });

  it("le nom est obligatoire : rien n'est envoyé sans lui", async () => {
    const { calls } = setup();

    await userEvent.click(screen.getByRole("button", { name: "Créer le client" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ce champ est obligatoire",
    );
    expect(writes(calls)).toEqual([]);
    expect(push).not.toHaveBeenCalled();
  });

  it("signale un téléphone déjà utilisé sans empêcher d'enregistrer", async () => {
    const { calls } = setup({
      "GET /api/customers": () => pageOf([existing], { page: 1, total: 1 }),
    });

    await userEvent.type(screen.getByLabelText("Téléphone"), "622000000");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Ce numéro est déjà celui de Grossiste Diallo.",
    );

    await userEvent.type(screen.getByLabelText("Nom *"), "Autre Diallo");
    await userEvent.click(screen.getByRole("button", { name: "Créer le client" }));

    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(writes(calls)).toHaveLength(1);
  });

  it("un numéro trop court n'interroge pas l'API", async () => {
    const { calls } = setup();

    await userEvent.type(screen.getByLabelText("Téléphone"), "6220");
    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(calls.filter((c) => c.url.startsWith("/api/customers"))).toEqual([]);
  });

  it("en modification : la fiche est préremplie, et son propre numéro n'est pas un doublon", async () => {
    const { calls } = setup(
      { "GET /api/customers": () => pageOf([existing], { page: 1, total: 1 }) },
      existing,
    );

    expect(screen.getByLabelText("Nom *")).toHaveValue("Grossiste Diallo");
    expect(screen.getByLabelText("Téléphone")).toHaveValue("622 00 00 00");
    await waitFor(() =>
      expect(calls.some((c) => c.url.startsWith("/api/customers?"))).toBe(true),
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("modifie la fiche et efface un champ vidé", async () => {
    const { calls } = setup({}, existing);

    await userEvent.clear(screen.getByLabelText("Téléphone"));
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/clients/fiche?id=s1"));
    expect(writes(calls)[0]).toMatchObject({
      method: "PATCH",
      url: "/api/customers/s1",
      body: { nom: "Grossiste Diallo", telephone: null },
    });
  });

  it("une erreur de l'API est dite, sans quitter le formulaire", async () => {
    setup({ "POST /api/customers": apiError(500, "INTERNAL", "Erreur") });
    await userEvent.type(screen.getByLabelText("Nom *"), "Diallo");

    await userEvent.click(screen.getByRole("button", { name: "Créer le client" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible d'enregistrer le client.",
    );
    expect(push).not.toHaveBeenCalled();
  });
});
