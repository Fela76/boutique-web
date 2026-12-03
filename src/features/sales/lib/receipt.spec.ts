import { describe, expect, it } from "vitest";
import type { LocalSale } from "@/lib/offline/db";
import { provisionalRef, receiptQrValue, receiptText, whatsappLink } from "./receipt";

const sale: LocalSale = {
  id: "abcdef12-0000-4000-8000-000000000000",
  userId: "u1",
  occurredAt: "2026-12-02T10:30:00.000Z",
  customerId: null,
  customerNom: null,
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
const labels = { ESPECES: "Espèces", ORANGE_MONEY: "Orange Money", MTN_MOMO: "MTN MoMo" };
const plain = (s: string) => s.replace(/\s/g, " ");

describe("receipt", () => {
  it("le QR contient le numéro, ou l'identifiant tant que le numéro n'existe pas", () => {
    expect(receiptQrValue({ id: "x", numero: "A1-000042" })).toBe("A1-000042");
    expect(receiptQrValue({ id: "x" })).toBe("x");
  });

  it("référence provisoire courte", () => {
    expect(provisionalRef(sale.id)).toBe("ABCDEF12");
  });

  it("le texte WhatsApp : boutique, lignes, total, paiements, reste dû", () => {
    const text = plain(
      receiptText(
        sale,
        { nom: "Chez Fodé", adresse: null, telephone: null },
        labels,
        "Reçu",
      ),
    );

    expect(text).toContain("*Chez Fodé*");
    expect(text).toContain("Savon Lux (pièce) 3 × 2 500 GNF = 7 500 GNF");
    expect(text).toContain("*Total : 7 500 GNF*");
    expect(text).toContain("Espèces : 5 000 GNF");
    expect(text).toContain("Reste dû : 2 500 GNF");
    expect(text).not.toContain("Remise");
  });

  it("sans info boutique (hors ligne) : un nom par défaut", () => {
    expect(receiptText(sale, undefined, labels, "Reçu")).toContain("*Boutik*");
  });

  it("le lien WhatsApp vise le client par ses chiffres, sinon n'importe quel contact", () => {
    expect(whatsappLink("Bonjour", "+224 622 00 00 00")).toBe(
      "https://wa.me/224622000000?text=Bonjour",
    );
    expect(whatsappLink("a b", null)).toBe("https://wa.me/?text=a%20b");
  });
});
