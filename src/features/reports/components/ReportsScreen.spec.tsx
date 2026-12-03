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
  parJour: [{ date: "2026-12-02", nombre: 12, total: 450_000 }],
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

describe("ReportsScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ventes : total, encaissé, crédit, remises, marge, par moyen, vendeur et jour", async () => {
    setup();

    const total = (await screen.findByText("Total des ventes"))
      .parentElement as HTMLElement;
    expect(plain(total.textContent)).toContain("450 000 GNF");
    expect(plain(total.textContent)).toContain("12 ventes");
    for (const [label, value] of [
      ["Encaissé", "400 000 GNF"],
      ["À crédit", "60 000 GNF"],
      ["Remises", "5 000 GNF"],
      ["Marge estimée", "120 000 GNF"],
    ] as const) {
      expect(
        plain((screen.getByText(label).parentElement as HTMLElement).textContent),
      ).toContain(value);
    }
    expect(screen.getByText("Espèces")).toBeInTheDocument();
    expect(screen.getByText("Orange Money")).toBeInTheDocument();
    expect(screen.getByText("Aminata")).toBeInTheDocument();
    expect(screen.getByText("02/12/2026")).toBeInTheDocument();
  });

  it("meilleures ventes : par montant, puis par quantité", async () => {
    const { calls } = setup();
    expect(await screen.findByText("1. Savon Lux")).toBeInTheDocument();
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
    await screen.findByText("Total des ventes");
    const first = callsTo(calls, "sales")[0];
    expect(first?.searchParams.get("from")).toMatch(/-01$/);

    await userEvent.click(screen.getByRole("radio", { name: "Aujourd'hui" }));

    await waitFor(() => {
      const last = callsTo(calls, "sales").at(-1);
      expect(last?.searchParams.get("from")).toBe(last?.searchParams.get("to"));
    });
  });

  it("stock : valeur, pertes par motif avec leur total, produits qui dorment", async () => {
    setup("?rapport=stock");

    const value = (await screen.findByText("Valeur du stock"))
      .parentElement as HTMLElement;
    expect(plain(value.textContent)).toContain("900 000 GNF");
    expect(plain(value.textContent)).toContain("50 produits");
    expect(
      screen.getByText("Pertes de la période : 4 500 GNF".replace(/ /g, " "), {
        exact: false,
      }),
    ).toBeInTheDocument();
    const loss = screen.getByText("Produit endommagé").closest("li") as HTMLElement;
    expect(plain(loss.textContent)).toContain("4 500 GNF");
    const sleeper = screen.getByText("Vieux stock").closest("li") as HTMLElement;
    expect(plain(sleeper.textContent)).toContain("jamais vendu");
    expect(plain(sleeper.textContent)).toContain("80 000 GNF");
  });

  it("dépenses : total et totaux par catégorie", async () => {
    setup("?rapport=depenses");

    const total = (await screen.findByText("Total des dépenses"))
      .parentElement as HTMLElement;
    expect(plain(total.textContent)).toContain("280 000 GNF");
    const row = screen.getByText("Loyer").closest("li") as HTMLElement;
    expect(plain(row.textContent)).toContain("250 000 GNF");
  });

  it("dettes : total dû et plus gros débiteurs, sans choix de période", async () => {
    setup("?rapport=dettes");

    const total = (await screen.findByText("Total dû par les clients"))
      .parentElement as HTMLElement;
    expect(plain(total.textContent)).toContain("50 000 GNF");
    expect(screen.getByRole("link", { name: "Mariam Camara" })).toHaveAttribute(
      "href",
      "/clients/c1",
    );
    expect(screen.queryByRole("radio", { name: "Cette année" })).not.toBeInTheDocument();
  });

  it("exporte le rapport affiché en PDF ou Excel, avec la période choisie", async () => {
    setup("?rapport=stock&periode=jour");

    const pdf = await screen.findByRole("link", { name: "Exporter en PDF" });
    const url = new URL(pdf.getAttribute("href") ?? "", "http://x");
    expect(url.pathname).toBe("/api/reports/stock");
    expect(url.searchParams.get("format")).toBe("pdf");
    expect(url.searchParams.get("from")).toBe(url.searchParams.get("to"));
    expect(pdf).toHaveAttribute("download", "rapport-stock.pdf");
    const excel = screen.getByRole("link", { name: "Exporter en Excel" });
    expect(
      new URL(excel.getAttribute("href") ?? "", "http://x").searchParams.get("format"),
    ).toBe("xlsx");
  });

  it("l'export des dettes n'envoie pas de période (l'API la refuserait)", async () => {
    setup("?rapport=dettes");

    const pdf = await screen.findByRole("link", { name: "Exporter en PDF" });
    const url = new URL(pdf.getAttribute("href") ?? "", "http://x");
    expect(url.pathname).toBe("/api/reports/debts");
    expect([...url.searchParams.keys()]).toEqual(["format"]);
  });

  it("une erreur de chargement est dite", async () => {
    setup("", { "GET /api/reports/sales": apiError(500, "INTERNAL", "Erreur") });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible de charger le rapport des ventes.",
    );
  });

  it("changer de rapport affiche l'autre", async () => {
    setup();
    await screen.findByText("Total des ventes");

    await userEvent.click(screen.getByRole("radio", { name: "Dépenses" }));

    expect(await screen.findByText("Total des dépenses")).toBeInTheDocument();
    expect(within(document.body).queryByText("Total des ventes")).not.toBeInTheDocument();
  });
});
