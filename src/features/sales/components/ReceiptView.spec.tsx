import "fake-indexeddb/auto";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDb, type LocalSale } from "@/lib/offline/db";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { ReceiptView } from "./ReceiptView";

const sale: LocalSale = {
  id: "abcdef12-0000-4000-8000-000000000000",
  userId: "u1",
  occurredAt: "2026-12-02T10:30:00.000Z",
  customerId: "k1",
  customerNom: "Mariam Camara",
  lignes: [
    {
      productId: "p1",
      packagingId: null,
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
};
const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

function setup(shown: LocalSale = sale) {
  stubApi({
    "GET /api/boutique": {
      nom: "Chez Fodé",
      slogan: null,
      adresse: "Madina",
      quartier: null,
      ville: null,
      telephone: "+224 622 00 00 00",
      telephone2: null,
      whatsapp: null,
      rccm: null,
      nif: null,
      logoUrl: null,
      messageRecu: null,
      numeroMarchand: null,
      recuLargeurMm: 80,
      recuAfficheLogo: true,
      recuAfficheAdresse: true,
      recuAfficheTelephones: true,
      recuAfficheLegal: false,
      recuAfficheQr: true,
    },
  });
  renderWithProviders(<ReceiptView sale={shown} seller="Aminata" />);
}

describe("ReceiptView", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("affiche les billets donnés : la part en espèces plus la monnaie, sans l'Orange Money", async () => {
    setup({
      ...sale,
      paiements: [
        { moyen: "ESPECES", montant: 6_000 },
        { moyen: "ORANGE_MONEY", montant: 1_500 },
      ],
      montantRegle: 7_500,
      monnaieRendue: 4_000,
      resteDu: 0,
    });

    const donne = (await screen.findByText("Donné")).parentElement as HTMLElement;
    expect(plain(donne.textContent)).toContain("10 000 GNF");
  });

  it("montre la boutique, la vente provisoire, les lignes, le total, le reste dû et le QR", async () => {
    setup();

    expect(await screen.findByText("Chez Fodé")).toBeInTheDocument();
    expect(screen.getByText("Madina")).toBeInTheDocument();
    expect(screen.getByText("Reçu provisoire ABCDEF12")).toBeInTheDocument();
    expect(screen.getByText(/Savon Lux \(pièce\)/)).toBeInTheDocument();
    expect(screen.getByText("Client : Mariam Camara")).toBeInTheDocument();
    const total = screen.getByText("Total").parentElement as HTMLElement;
    expect(plain(total.textContent)).toContain("7 500 GNF");
    const reste = screen.getByText("Reste dû").parentElement as HTMLElement;
    expect(plain(reste.textContent)).toContain("2 500 GNF");
    expect(await screen.findByAltText("QR code de la vente")).toHaveAttribute(
      "src",
      expect.stringContaining("data:image/png"),
    );
  });

  it("sans réponse de la boutique (hors ligne), le reçu s'affiche quand même", async () => {
    stubApi({});
    renderWithProviders(<ReceiptView sale={sale} seller={null} />);

    expect(await screen.findByText("Boutik")).toBeInTheDocument();
  });

  it("Imprimer et PDF ouvrent la fenêtre d'impression", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    setup();

    await userEvent.click(await screen.findByRole("button", { name: "Imprimer" }));
    await userEvent.click(screen.getByRole("button", { name: "PDF" }));

    expect(print).toHaveBeenCalledTimes(2);
    print.mockRestore();
  });

  it("le format ticket ou A4 se choisit", async () => {
    setup();

    await userEvent.click(await screen.findByRole("radio", { name: "A4" }));

    expect(document.getElementById("recu")).toHaveAttribute("data-format", "a4");
  });

  it("WhatsApp ouvre le lien vers le téléphone du client avec le texte du reçu", async () => {
    await getDb().customers.put({
      id: "k1",
      nom: "Mariam Camara",
      telephone: "+224 622 11 22 33",
    });
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    setup();

    await userEvent.click(await screen.findByRole("button", { name: "WhatsApp" }));

    await vi.waitFor(() => expect(open).toHaveBeenCalled());
    const [url] = open.mock.calls[0] as [string];
    expect(url).toContain("https://wa.me/224622112233?text=");
    expect(decodeURIComponent(url)).toContain("Savon Lux");
    open.mockRestore();
  });
});
