import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { apiError, stubApi } from "@/test/fake-api";
import { movement } from "@/test/movement";
import { renderWithProviders } from "@/test/render";
import { MovementDetailScreen } from "./MovementDetailScreen";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

let currentUser: SessionUser;
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: currentUser }),
}));

const admin: SessionUser = {
  id: "u1",
  nom: "Fatou",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};
const lecteur: SessionUser = { ...admin, permissions: ["stock.read"] };

const sortie = movement({
  id: "m1",
  precision: "Carton tombé",
  appareil: { id: "d1", nom: "Caisse 1" },
});

function setup(item = sortie, extra: Record<string, object> = {}) {
  const api = stubApi({
    [`GET /api/stock/movements/${item.id}`]: item,
    ...extra,
  });
  renderWithProviders(<MovementDetailScreen id={item.id} />);
  return api;
}

describe("MovementDetailScreen", () => {
  beforeEach(() => {
    currentUser = admin;
    push.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("montre la quantité, le produit, avant et après, la valeur, l'auteur et le motif", async () => {
    setup();

    expect(await screen.findByText("Sortie hors vente")).toBeInTheDocument();
    expect(screen.getByText("−3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Savon Lux/ })).toHaveAttribute(
      "href",
      "/produits/fiche?id=p1",
    );
    const text = document.body.textContent ?? "";
    expect(text).toContain("Stock avant");
    expect(text).toContain("Stock après");
    expect(text.replace(/\s/g, " ")).toContain("-3 000 GNF");
    expect(screen.getByText("Fodé · Caisse 1")).toBeInTheDocument();
    expect(screen.getByText("Produit endommagé")).toBeInTheDocument();
    expect(screen.getByText("Carton tombé")).toBeInTheDocument();
    expect(screen.getByText("Un mouvement ne se supprime jamais.")).toBeInTheDocument();
  });

  it("un mouvement inconnu : message clair", async () => {
    stubApi({
      "GET /api/stock/movements/zz": apiError(404, "NOT_FOUND", "Mouvement introuvable."),
    });
    renderWithProviders(<MovementDetailScreen id="zz" />);

    expect(await screen.findByText("Ce mouvement n'existe pas.")).toBeInTheDocument();
  });

  it("un mouvement déjà annulé renvoie vers son annulation, sans bouton d'annulation", async () => {
    setup(movement({ id: "m1", annuleParId: "m2", annulable: false }));

    const link = await screen.findByRole("link", {
      name: /annulé par un mouvement inverse/,
    });
    expect(link).toHaveAttribute("href", "/stock/mouvements/fiche?id=m2");
    expect(
      screen.queryByRole("button", { name: "Annuler ce mouvement" }),
    ).not.toBeInTheDocument();
  });

  it("un mouvement inverse renvoie vers l'original", async () => {
    setup(
      movement({
        id: "m2",
        type: "ANNULATION_MOUVEMENT",
        quantite: 3,
        annuleMouvementId: "m1",
        annulable: false,
        motif: "AUTRE",
        precision: "Erreur de saisie",
      }),
    );

    const link = await screen.findByRole("link", { name: /voir le mouvement d'origine/ });
    expect(link).toHaveAttribute("href", "/stock/mouvements/fiche?id=m1");
  });

  it("une vente n'a pas de bouton d'annulation", async () => {
    setup(movement({ id: "m3", type: "VENTE", annulable: false, motif: null }));

    await screen.findByText("Vente");
    expect(
      screen.queryByRole("button", { name: "Annuler ce mouvement" }),
    ).not.toBeInTheDocument();
  });

  it("sans la permission d'annuler, pas de bouton", async () => {
    currentUser = lecteur;
    setup();

    await screen.findByText("Sortie hors vente");
    expect(
      screen.queryByRole("button", { name: "Annuler ce mouvement" }),
    ).not.toBeInTheDocument();
  });

  describe("annulation", () => {
    const inverse = movement({
      id: "m9",
      type: "ANNULATION_MOUVEMENT",
      quantite: 3,
      annuleMouvementId: "m1",
      annulable: false,
    });

    async function openSheet() {
      await userEvent.click(
        await screen.findByRole("button", { name: "Annuler ce mouvement" }),
      );
      return screen.getByRole("dialog");
    }

    it("le motif est obligatoire : rien n'est envoyé sans lui", async () => {
      const { calls } = setup();
      const dialog = await openSheet();

      await userEvent.click(
        within(dialog).getByRole("button", { name: "Créer le mouvement inverse" }),
      );

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        "Le motif est obligatoire.",
      );
      expect(calls.filter((call) => call.method === "POST")).toEqual([]);
    });

    it("envoie le motif, puis ouvre le mouvement inverse", async () => {
      const { calls } = setup(sortie, {
        "POST /api/stock/movements/m1/reverse": inverse,
      });
      const dialog = await openSheet();

      await userEvent.type(
        within(dialog).getByLabelText("Motif *"),
        "  Erreur de saisie ",
      );
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Créer le mouvement inverse" }),
      );

      await waitFor(() =>
        expect(push).toHaveBeenCalledWith("/stock/mouvements/fiche?id=m9"),
      );
      const post = calls.find((call) => call.method === "POST");
      expect(post?.body).toEqual({ motif: "Erreur de saisie" });
    });

    it("annoncé « +3 » : le mouvement inverse a le signe opposé", async () => {
      setup();
      const dialog = await openSheet();

      expect(within(dialog).getByText(/\(\+3\)/)).toBeInTheDocument();
    });

    it("déjà annulé entre-temps : le dit, sans rien fermer", async () => {
      setup(sortie, {
        "POST /api/stock/movements/m1/reverse": apiError(
          409,
          "MOVEMENT_ALREADY_REVERSED",
          "Ce mouvement a déjà été annulé.",
          { reversedById: "m5" },
        ),
      });
      const dialog = await openSheet();

      await userEvent.type(within(dialog).getByLabelText("Motif *"), "Erreur");
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Créer le mouvement inverse" }),
      );

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        "Ce mouvement a déjà été annulé.",
      );
      expect(push).not.toHaveBeenCalled();
    });

    it("mouvement non annulable : message dédié", async () => {
      setup(sortie, {
        "POST /api/stock/movements/m1/reverse": apiError(
          422,
          "MOVEMENT_NOT_REVERSIBLE",
          "Un mouvement de vente s'annule en annulant la vente.",
        ),
      });
      const dialog = await openSheet();

      await userEvent.type(within(dialog).getByLabelText("Motif *"), "Erreur");
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Créer le mouvement inverse" }),
      );

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        "Ce mouvement ne peut pas être annulé.",
      );
    });
  });
});
