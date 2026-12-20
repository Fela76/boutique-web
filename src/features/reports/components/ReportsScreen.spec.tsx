import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { ReportsScreen } from "./ReportsScreen";

const sales = {
  from: "2026-12-01",
  to: "2026-12-31",
  nombre: 12,
  total: 450_000,
  encaisse: 400_000,
  credit: 60_000,
  remises: 5_000,
  marge: 120_000,
  parMoyen: [
    { moyen: "ESPECES", montant: 300_000 },
    { moyen: "ORANGE_MONEY", montant: 100_000 },
  ],
  parVendeur: [{ vendeurId: "u2", vendeur: "Aminata", nombre: 12, total: 450_000 }],
  parTarif: [
    { tarif: "DETAIL", ventes: 8, montant: 300_000 },
    { tarif: "GROS", ventes: 3, montant: 120_000 },
    { tarif: null, ventes: 1, montant: 30_000 },
  ],
  parJour: [{ date: "2026-12-02", nombre: 12, total: 450_000 }],
};
const prices = {
  lignes: [
    {
      productId: "p1",
      nom: "Savon Lux",
      libelle: "pièce",
      tarif: "GROS",
      vendeurId: "u2",
      vendeur: "Aminata",
      quantite: 30,
      prixMoyen: 2_300,
      prixBas: 2_100,
      prixHaut: 2_500,
      ecartMoyen: null,
    },
  ],
};
const top = {
  par: "montant",
  produits: [
    { productId: "p1", nom: "Savon Lux", quantite: 40, montant: 100_000 },
    { productId: "p2", nom: "Eau 1,5 l", quantite: 120, montant: 90_000 },
  ],
};
const stock = {
  valeur: 900_000,
  produits: 50,
  pertes: [{ motif: "PRODUIT_ENDOMMAGE", mouvements: 2, quantite: 3, valeur: 4_500 }],
  totalPertes: 4_500,
  jours: 30,
  dorment: [
    {
      productId: "p9",
      nom: "Vieux stock",
      stock: 40,
      valeur: 80_000,
      derniereVente: null,
    },
  ],
};
const expenses = {
  total: 280_000,
  nombre: 3,
  parCategorie: [{ categoryId: "k1", categorie: "Loyer", total: 250_000, nombre: 2 }],
};
const debts = {
  totalDette: 50_000,
  avecDette: 2,
  clients: [{ id: "c1", nom: "Mariam Camara", telephone: "622 11 22 33", dette: 30_000 }],
};

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

function setup(searchParams = "", extra: Record<string, unknown> = {}) {
  const api = stubApi({
    "GET /api/reports/sales": sales,
    "GET /api/reports/top-products": top,
    "GET /api/reports/prices": prices,
    "GET /api/reports/stock": stock,
    "GET /api/reports/expenses": expenses,
    "GET /api/reports/debts": debts,
    ...extra,
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams} hasMemory>
      <ReportsScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

const callsTo = (calls: { url: string }[], path: string) =>
  calls
    .filter((c) => c.url.startsWith(`/api/reports/${path}`))
    .map((c) => new URL(c.url, "http://x"));

/** Les téléchargements de la fenêtre de test : les noms de fichiers enregistrés. */
let saved: string[] = [];
function stubFiles(): void {
  saved = [];
  vi.stubGlobal(
    "URL",
    Object.assign(URL, {
      createObjectURL: () => "blob:test",
      revokeObjectURL: () => undefined,
    }),
  );
  vi.stubGlobal("open", () => ({ location: { href: "" }, close: () => undefined }));
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
}

describe("ReportsScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("une seule page : ventes, encaissé, dépenses et dettes clients", async () => {
    setup();

    for (const [label, value] of [
      ["Ventes", "450 000"],
      ["Encaissé", "400 000"],
      ["Dépenses", "280 000"],
      ["Dettes clients", "50 000"],
    ] as const) {
      const tile = (await screen.findByText(label, { selector: "p" }))
        .parentElement as HTMLElement;
      await waitFor(() => expect(plain(tile.textContent)).toContain(value));
    }
  });

  it("par moyen de paiement (avec le crédit) et par vendeur", async () => {
    setup();

    const methods = (
      await screen.findByRole("heading", { name: "Par moyen de paiement" })
    ).parentElement?.parentElement as HTMLElement;
    expect(within(methods).getByText("Espèces")).toBeInTheDocument();
    expect(within(methods).getByText("Orange Money")).toBeInTheDocument();
    expect(
      plain(within(methods).getByText("Crédit").parentElement?.textContent ?? ""),
    ).toContain("60 000 GNF");
    expect(screen.getByText("Aminata")).toBeInTheDocument();
  });

  it("détail et gros : le montant de chaque tarif, et les ventes d'avant sont « Non classé »", async () => {
    setup();

    const panel = (await screen.findByRole("heading", { name: "Détail et gros" }))
      .parentElement?.parentElement as HTMLElement;
    expect(
      plain(within(panel).getByText("Détail").parentElement?.textContent ?? ""),
    ).toContain("300 000 GNF");
    expect(
      plain(within(panel).getByText("Gros").parentElement?.textContent ?? ""),
    ).toContain("120 000 GNF");
    expect(within(panel).getByText("Non classé")).toBeInTheDocument();
  });

  it("prix pratiqués : le tarif, le prix le plus bas et le plus haut", async () => {
    setup();

    expect(
      await screen.findByText(/Gros · Aminata · de 2 100 GNF à 2 500 GNF/),
    ).toBeInTheDocument();
  });

  it("meilleures ventes : par montant, puis par quantité", async () => {
    const { calls } = setup();
    expect(await screen.findByText("Savon Lux")).toBeInTheDocument();
    expect(
      plain((screen.getByText("40 vendus").closest("li") as HTMLElement).textContent),
    ).toContain("100 000 GNF");

    await userEvent.click(screen.getByRole("radio", { name: "Quantité" }));

    await waitFor(() =>
      expect(callsTo(calls, "top-products").at(-1)?.searchParams.get("par")).toBe(
        "quantite",
      ),
    );
  });

  it("demande la période choisie à l'API : ce mois par défaut, puis aujourd'hui", async () => {
    const { calls } = setup();
    await screen.findByText("Savon Lux");
    const first = callsTo(calls, "sales")[0];
    expect(first?.searchParams.get("from")).toMatch(/-01$/);

    await userEvent.click(screen.getByRole("radio", { name: "Aujourd'hui" }));

    await waitFor(() => {
      const last = callsTo(calls, "sales").at(-1);
      expect(last?.searchParams.get("from")).toBe(last?.searchParams.get("to"));
    });
  });

  it("stock : valeur, marge réelle, pertes par motif avec leur total, produits qui dorment", async () => {
    setup();

    const value = (await screen.findByText("Valeur du stock"))
      .parentElement as HTMLElement;
    expect(plain(value.textContent)).toContain("900 000");
    const margin = screen.getByText("Marge réelle").parentElement as HTMLElement;
    await waitFor(() => expect(plain(margin.textContent)).toContain("26,7 %"));
    expect(plain(margin.textContent)).toContain("120 000 GNF");
    const loss = (await screen.findByText("Produit endommagé"))
      .parentElement as HTMLElement;
    expect(plain(loss.textContent)).toContain("4 500 GNF");
    const sleeper = screen.getByText("Vieux stock").closest("li") as HTMLElement;
    expect(plain(sleeper.textContent)).toContain("jamais vendu");
    expect(plain(sleeper.textContent)).toContain("80 000 GNF");
  });

  it("un lien vers l'historique des ventes", async () => {
    setup();

    expect(
      await screen.findByRole("link", { name: "Historique des ventes" }),
    ).toHaveAttribute("href", "/ventes/historique");
  });

  it("le bouton PDF exporte les ventes de la période choisie, enregistre et le dit", async () => {
    const { calls } = setup("?periode=jour");
    stubFiles();

    const pdf = await screen.findAllByRole("button", { name: "Exporter en PDF" });
    await userEvent.click(pdf[0] as HTMLElement);

    expect(
      await screen.findByText("Téléchargé : rapport-ventes.pdf"),
    ).toBeInTheDocument();
    const url = new URL(
      calls.filter((c) => c.url.includes("format=pdf")).at(-1)?.url ?? "",
      "http://x",
    );
    expect(url.pathname).toBe("/api/reports/sales");
    expect(url.searchParams.get("from")).toBe(url.searchParams.get("to"));
    expect(saved).toEqual(["rapport-ventes.pdf"]);
  });

  it("un export refusé par le serveur est dit, rien n'est enregistré", async () => {
    setup("", { "GET /api/reports/debts": () => new Response("x", { status: 500 }) });
    stubFiles();

    await userEvent.click(
      await screen.findByRole("button", { name: "Exporter en PDF · Dettes" }),
    );

    expect(
      await screen.findByText(/Impossible de préparer le rapport/),
    ).toBeInTheDocument();
    expect(saved).toEqual([]);
  });

  it("chaque rapport s'exporte en PDF ou Excel ; les dettes sans période", async () => {
    const { calls } = setup();
    stubFiles();

    await userEvent.click(
      await screen.findByRole("button", { name: "Exporter en PDF · Dettes" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Exporter en Excel · Stock" }),
    );

    await waitFor(() => expect(saved).toHaveLength(2));
    const debtsUrl = new URL(
      calls.filter((c) => c.url.includes("format=pdf")).at(-1)?.url ?? "",
      "http://x",
    );
    expect(debtsUrl.pathname).toBe("/api/reports/debts");
    expect([...debtsUrl.searchParams.keys()]).toEqual(["format"]);
    expect(saved).toEqual(["rapport-dettes.pdf", "rapport-stock.xlsx"]);
  });

  it("une erreur de chargement est dite", async () => {
    setup("", { "GET /api/reports/sales": apiError(500, "INTERNAL", "Erreur") });

    expect(await screen.findAllByRole("alert")).not.toHaveLength(0);
    expect((await screen.findAllByRole("alert"))[0]).toHaveTextContent(
      "Impossible de charger le rapport des ventes.",
    );
  });
});
