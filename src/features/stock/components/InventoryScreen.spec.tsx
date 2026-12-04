import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import type { InventoryDetail, InventoryLine } from "../api/inventory-schemas";
import { InventoryScreen } from "./InventoryScreen";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

function line(
  partial: Partial<InventoryLine> & { productId: string; nom: string },
): InventoryLine {
  return {
    unite: "pièce",
    decimale: false,
    quantiteTheorique: 34,
    quantiteComptee: 34,
    ecart: 0,
    valeurEcart: 0,
    ...partial,
  };
}

const savon = line({
  productId: "p1",
  nom: "Savon Lux",
  quantiteComptee: 30,
  ecart: -4,
  valeurEcart: -4000,
});
const eau = line({
  productId: "p2",
  nom: "Eau 1,5 l",
  quantiteTheorique: 10,
  quantiteComptee: 10,
});

function session(partial: Partial<InventoryDetail> = {}): InventoryDetail {
  const lignes = partial.lignes ?? [savon, eau];
  return {
    id: "i1",
    numero: "INV-003",
    statut: "EN_COURS",
    note: null,
    creePar: "Fodé",
    validePar: null,
    produits: lignes.length,
    ecarts: null,
    valeurEcart: null,
    createdAt: "2026-12-02T09:00:00.000Z",
    valideLe: null,
    nbEcarts: lignes.filter((l) => l.ecart !== 0).length,
    totalEcart: lignes.reduce((sum, l) => sum + l.valeurEcart, 0),
    ...partial,
    lignes,
  };
}

const riz = {
  id: "p3",
  nom: "Riz en vrac",
  unite: { id: "u2", nom: "kg", decimale: true },
  stock: 20,
};

function setup(detail: InventoryDetail = session(), extra: Record<string, unknown> = {}) {
  const api = stubApi({
    "GET /api/inventories/i1": detail,
    "GET /api/products": pageOf([riz], { page: 1, total: 1 }),
    ...extra,
  });
  renderWithProviders(<InventoryScreen id="i1" />);
  return api;
}

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");
const posts = (calls: { method: string; url: string }[], suffix: string) =>
  calls.filter((c) => c.method === "POST" && c.url === `/api/inventories/i1/${suffix}`);

describe("InventoryScreen", () => {
  beforeEach(() => push.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("montre le numéro, les chiffres clés et chaque ligne avec son écart en unités et en GNF", async () => {
    setup();

    expect(await screen.findByRole("heading", { name: "INV-003" })).toBeInTheDocument();
    expect(screen.getByText("02/12/2026 · Fodé")).toBeInTheDocument();
    const card = screen.getByText("Comptés").closest("div")?.parentElement as HTMLElement;
    expect(within(card).getByText("2")).toBeInTheDocument();
    expect(within(card).getByText("1")).toBeInTheDocument();
    expect(plain(within(card).getByText(/4\s000/).textContent)).toBe("-4 000 GNF");

    const row = screen.getByText("Savon Lux").closest("li") as HTMLElement;
    expect(within(row).getByText("Stock attendu : 34 pièces")).toBeInTheDocument();
    expect(plain(within(row).getByText(/−4/).textContent)).toBe("−4 · -4 000 GNF");
    const ok = screen.getByText("Eau 1,5 l").closest("li") as HTMLElement;
    expect(within(ok).getByText("Aucun écart")).toBeInTheDocument();
  });

  it("une session ouverte propose d'ajouter, de scanner, de valider et d'abandonner", async () => {
    setup();

    await screen.findByText("Savon Lux");
    expect(
      screen.getByRole("button", { name: "Scanner un article" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Valider l'inventaire et ajuster le stock" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Abandonner cet inventaire" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Quantité comptée de Savon Lux")).toHaveValue("30");
  });

  describe("compter", () => {
    it("ajoute un produit : on le cherche, on saisit la quantité, la ligne apparaît avec son écart", async () => {
      const { calls } = setup(session({ lignes: [], produits: 0 }), {
        "PUT /api/inventories/i1/items/p3": line({
          productId: "p3",
          nom: "Riz en vrac",
          unite: "kg",
          decimale: true,
          quantiteTheorique: 20,
          quantiteComptee: 18.5,
          ecart: -1.5,
          valeurEcart: -750,
        }),
      });
      await screen.findByText(/Ajoutez les produits/);

      await userEvent.click(screen.getByRole("button", { name: /Choisir un produit/ }));
      const dialog = await screen.findByRole("dialog");
      await userEvent.click(
        await within(dialog).findByRole("button", { name: /Riz en vrac/ }),
      );
      await userEvent.type(screen.getByLabelText("Quantité comptée (kg)"), "18,5");
      await userEvent.click(screen.getByRole("button", { name: "Ajouter" }));

      const row = (
        await screen.findByText("Riz en vrac", { selector: "span.truncate" })
      ).closest("li") as HTMLElement;
      expect(plain(within(row).getByText(/−1,5/).textContent)).toBe("−1,5 · -750 GNF");
      const put = calls.find((c) => c.method === "PUT");
      expect(put?.url).toBe("/api/inventories/i1/items/p3");
      expect(put?.body).toEqual({ quantiteComptee: 18.5 });
      expect(screen.getByText("Comptés").closest("div")).toHaveTextContent("1");
    });

    it("corrige un comptage en quittant le champ : seule une vraie modification est envoyée", async () => {
      const { calls } = setup(session(), {
        "PUT /api/inventories/i1/items/p1": {
          ...savon,
          quantiteComptee: 28,
          ecart: -6,
          valeurEcart: -6000,
        },
      });
      const field = await screen.findByLabelText("Quantité comptée de Savon Lux");

      await userEvent.click(field);
      await userEvent.tab();
      expect(calls.filter((c) => c.method === "PUT")).toEqual([]);

      await userEvent.clear(field);
      await userEvent.type(field, "28");
      await userEvent.tab();

      await waitFor(() =>
        expect(calls.filter((c) => c.method === "PUT")).toHaveLength(1),
      );
      expect(calls.find((c) => c.method === "PUT")?.body).toEqual({
        quantiteComptee: 28,
      });
      expect(plain((await screen.findByText(/−6/)).textContent)).toBe("−6 · -6 000 GNF");
    });

    it("un champ vidé revient au chiffre enregistré, sans rien envoyer", async () => {
      const { calls } = setup();
      const field = await screen.findByLabelText("Quantité comptée de Savon Lux");

      await userEvent.clear(field);
      await userEvent.tab();

      expect(field).toHaveValue("30");
      expect(calls.filter((c) => c.method === "PUT")).toEqual([]);
    });

    it("retire une ligne et recalcule les totaux", async () => {
      const { calls } = setup(session(), {
        "DELETE /api/inventories/i1/items/p1": new Response(null, { status: 204 }),
      });

      await userEvent.click(
        await screen.findByRole("button", { name: "Retirer Savon Lux" }),
      );

      await waitFor(() =>
        expect(screen.queryByText("Savon Lux")).not.toBeInTheDocument(),
      );
      expect(
        calls.some(
          (c) => c.method === "DELETE" && c.url === "/api/inventories/i1/items/p1",
        ),
      ).toBe(true);
      expect(screen.getByText("Eau 1,5 l")).toBeInTheDocument();
    });

    it("une unité entière n'accepte pas de virgule", async () => {
      setup();
      const field = await screen.findByLabelText("Quantité comptée de Savon Lux");

      await userEvent.clear(field);
      await userEvent.type(field, "2,5");

      expect(field).toHaveValue("25");
    });

    it("une session terminée entre-temps : le dit", async () => {
      setup(session(), {
        "PUT /api/inventories/i1/items/p1": apiError(
          409,
          "INVENTORY_CLOSED",
          "Cet inventaire est terminé.",
        ),
      });
      const field = await screen.findByLabelText("Quantité comptée de Savon Lux");

      await userEvent.clear(field);
      await userEvent.type(field, "20");
      await userEvent.tab();

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Cet inventaire est terminé : il ne se modifie plus.",
      );
    });
  });

  describe("scan", () => {
    it("un code saisi trouve le produit, prêt à compter", async () => {
      setup(session(), {
        "GET /api/products/by-barcode/6001234567890": {
          produit: riz,
          conditionnement: null,
        },
      });
      await screen.findByText("Savon Lux");

      await userEvent.click(screen.getByRole("button", { name: "Scanner un article" }));
      const dialog = await screen.findByRole("dialog");
      await userEvent.type(
        within(dialog).getByLabelText("Ou saisissez le code-barres"),
        "6001234567890",
      );
      await userEvent.click(within(dialog).getByRole("button", { name: "Chercher" }));

      expect(await screen.findByLabelText("Quantité comptée (kg)")).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("un code inconnu : le dit, la feuille reste ouverte", async () => {
      setup(session(), {
        "GET /api/products/by-barcode/0000": apiError(
          404,
          "NOT_FOUND",
          "Produit introuvable.",
        ),
      });
      await screen.findByText("Savon Lux");

      await userEvent.click(screen.getByRole("button", { name: "Scanner un article" }));
      const dialog = await screen.findByRole("dialog");
      await userEvent.type(
        within(dialog).getByLabelText("Ou saisissez le code-barres"),
        "0000",
      );
      await userEvent.click(within(dialog).getByRole("button", { name: "Chercher" }));

      // La caméra, indisponible ici, affiche aussi une alerte : on cible le message du code.
      expect(
        await within(dialog).findByText("Aucun produit avec le code 0000."),
      ).toBeInTheDocument();
      expect(screen.getByRole("dialog")).toBe(dialog);
    });
  });

  describe("valider", () => {
    const validated = session({
      statut: "VALIDE",
      validePar: "Fodé",
      valideLe: "2026-12-02T11:00:00.000Z",
      ecarts: 1,
      valeurEcart: -4000,
    });

    it("demande confirmation en rappelant les écarts et leur valeur, puis ajuste le stock", async () => {
      // Comme le vrai serveur : une fois validée, la session se relit validée.
      let done = false;
      const { calls } = setup(session(), {
        "GET /api/inventories/i1": () => (done ? validated : session()),
        "POST /api/inventories/i1/validate": () => {
          done = true;
          return validated;
        },
      });

      await userEvent.click(
        await screen.findByRole("button", {
          name: "Valider l'inventaire et ajuster le stock",
        }),
      );
      const dialog = await screen.findByRole("dialog");
      expect(plain(within(dialog).getByText(/écart/).textContent)).toContain(
        "1 écart · -4 000 GNF",
      );
      expect(posts(calls, "validate")).toEqual([]);

      await userEvent.click(
        within(dialog).getByRole("button", { name: "Valider et ajuster le stock" }),
      );

      expect(
        await screen.findByText("Inventaire validé · stock ajusté."),
      ).toBeInTheDocument();
      expect(posts(calls, "validate")).toHaveLength(1);
      expect(
        screen.queryByRole("button", { name: "Scanner un article" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByLabelText("Quantité comptée de Savon Lux"),
      ).not.toBeInTheDocument();
    });

    it("revenir en arrière n'envoie rien", async () => {
      const { calls } = setup();

      await userEvent.click(
        await screen.findByRole("button", {
          name: "Valider l'inventaire et ajuster le stock",
        }),
      );
      await userEvent.click(
        within(await screen.findByRole("dialog")).getByRole("button", { name: "Fermer" }),
      );

      expect(posts(calls, "validate")).toEqual([]);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("sans produit compté, on ne peut pas valider", async () => {
      setup(session({ lignes: [] }));

      expect(
        await screen.findByRole("button", {
          name: "Valider l'inventaire et ajuster le stock",
        }),
      ).toBeDisabled();
    });

    it("une session validée est en lecture seule : quantités affichées, pas de champs", async () => {
      setup(validated);

      expect(
        await screen.findByText("Inventaire validé · stock ajusté."),
      ).toBeInTheDocument();
      const row = screen.getByText("Savon Lux").closest("li") as HTMLElement;
      expect(within(row).getByText("30")).toBeInTheDocument();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", {
          name: "Valider l'inventaire et ajuster le stock",
        }),
      ).not.toBeInTheDocument();
    });

    it("une erreur à la validation est dite dans la confirmation", async () => {
      setup(session(), {
        "POST /api/inventories/i1/validate": apiError(
          409,
          "INVENTORY_CLOSED",
          "Cet inventaire est terminé.",
        ),
      });

      await userEvent.click(
        await screen.findByRole("button", {
          name: "Valider l'inventaire et ajuster le stock",
        }),
      );
      const dialog = await screen.findByRole("dialog");
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Valider et ajuster le stock" }),
      );

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        "Cet inventaire est terminé : il ne se modifie plus.",
      );
    });
  });

  describe("abandonner", () => {
    it("demande confirmation, puis revient à l'historique sans toucher au stock", async () => {
      const { calls } = setup(session(), {
        "POST /api/inventories/i1/abandon": session({ statut: "ABANDONNE" }),
      });

      await userEvent.click(
        await screen.findByRole("button", { name: "Abandonner cet inventaire" }),
      );
      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByText(/le stock ne changera pas/)).toBeInTheDocument();
      expect(posts(calls, "abandon")).toEqual([]);

      await userEvent.click(within(dialog).getByRole("button", { name: "Abandonner" }));

      await waitFor(() => expect(push).toHaveBeenCalledWith("/stock/inventaires"));
      expect(posts(calls, "abandon")).toHaveLength(1);
    });

    it("une session abandonnée se lit seulement", async () => {
      setup(session({ statut: "ABANDONNE" }));

      expect(
        await screen.findByText("Inventaire abandonné : le stock n'a pas été touché."),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Abandonner cet inventaire" }),
      ).not.toBeInTheDocument();
    });
  });

  it("un inventaire inconnu : message clair", async () => {
    stubApi({
      "GET /api/inventories/zz": apiError(404, "NOT_FOUND", "Inventaire introuvable."),
    });
    renderWithProviders(<InventoryScreen id="zz" />);

    expect(await screen.findByText("Cet inventaire n'existe pas.")).toBeInTheDocument();
  });
});
