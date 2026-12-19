import { describe, expect, it } from "vitest";
import type { LocalSale } from "@/lib/offline/db";
import {
  merchantNumberFor,
  provisionalRef,
  receiptHeader,
  receiptQrValue,
  receiptText,
  whatsappLink,
  type ReceiptShop,
} from "./receipt";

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

describe("receiptHeader — le reçu suit les réglages", () => {
  const shop: ReceiptShop = {
    nom: "Chez Mariam",
    slogan: "Tout pour la maison",
    adresse: "Marché Madina",
    quartier: "Madina",
    ville: "Conakry",
    telephone: "622000000",
    telephone2: "622111111",
    whatsapp: "622222222",
    rccm: "RCCM-1",
    nif: "NIF-2",
    logoUrl: "https://img/logo.jpg",
    affiche: { logo: true, adresse: true, telephones: true, legal: true, qr: true },
  };

  it("affiche tout ce qui est coché", () => {
    expect(receiptHeader(shop)).toEqual({
      name: "Chez Mariam",
      tagline: "Tout pour la maison",
      logo: "https://img/logo.jpg",
      address: "Marché Madina, Madina, Conakry",
      phones: ["622000000", "622111111", "WhatsApp 622222222"],
      legal: ["RCCM RCCM-1", "NIF NIF-2"],
    });
  });

  it("masque ce qui est décoché", () => {
    const header = receiptHeader({
      ...shop,
      affiche: {
        logo: false,
        adresse: false,
        telephones: false,
        legal: false,
        qr: false,
      },
    });
    expect(header.logo).toBeNull();
    expect(header.address).toBeNull();
    expect(header.phones).toEqual([]);
    expect(header.legal).toEqual([]);
  });

  it("sans réglage connu, RCCM/NIF restent cachés et le reste s'affiche comme avant", () => {
    const header = receiptHeader({ nom: "Boutique", adresse: "Rue 1", telephone: "622" });
    expect(header.address).toBe("Rue 1");
    expect(header.phones).toEqual(["622"]);
    expect(header.legal).toEqual([]);
  });

  it("le numéro marchand n'est imprimé que pour un paiement mobile", () => {
    const withNumber = { ...shop, numeroMarchand: "622999999" };
    expect(
      merchantNumberFor(withNumber, { paiements: [{ moyen: "ESPECES", montant: 1000 }] }),
    ).toBeNull();
    expect(
      merchantNumberFor(withNumber, {
        paiements: [{ moyen: "ORANGE_MONEY", montant: 1000 }],
      }),
    ).toBe("622999999");
  });

  it("le message de la boutique et le numéro marchand finissent le reçu texte", () => {
    const sale = {
      id: "abcdef12-0000-4000-8000-000000000000",
      occurredAt: "2026-12-19T10:00:00Z",
      lignes: [],
      paiements: [{ moyen: "MTN_MOMO" as const, montant: 5000 }],
      remise: 0,
      total: 5000,
      monnaieRendue: 0,
      resteDu: 0,
    } as unknown as LocalSale;
    const text = receiptText(
      sale,
      { ...shop, numeroMarchand: "622999999", messageRecu: "À demain !" },
      { ESPECES: "Espèces", ORANGE_MONEY: "OM", MTN_MOMO: "MTN" },
      "Reçu",
    );
    expect(text).toContain("N° marchand : 622999999");
    expect(text.trim().endsWith("À demain !")).toBe(true);
    expect(text).toContain("RCCM RCCM-1");
  });
});
