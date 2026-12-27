import "fake-indexeddb/auto";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/offline/db";
import { CATALOG_SYNCED_AT } from "@/lib/offline/catalog-sync";
import { resetCatalogIndex } from "@/lib/offline/local-catalog";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { CartProvider } from "../lib/cart-context";
import { CheckoutScreen } from "./CheckoutScreen";
import { SellScreen } from "./SellScreen";

// Deux écrans (Vendre, puis Encaisser) : le faux routeur change l'écran affiché.
const nav = vi.hoisted(() => ({ go: undefined as ((path: string) => void) | undefined }));
vi.mock("next/navigation", () => {
  const router = {
    prefetch: () => undefined,
    push: (p: string) => nav.go?.(p),
    replace: (p: string) => nav.go?.(p),
  };
  return { useRouter: () => router, usePathname: () => "/vente" };
});

function Harness() {
  const [path, setPath] = useState("/vente");
  useEffect(() => {
    nav.go = setPath;
  }, []);
  return (
    <CartProvider>
      {path === "/vente/encaisser" ? <CheckoutScreen /> : <SellScreen />}
    </CartProvider>
  );
}

const me = (role: "ADMIN" | "VENDEUR") => ({
  id: "u1",
  nom: "Aminata",
  role,
  boutiqueId: "b1",
  deviceId: "d1",
  mustChangePassword: false,
  permissions: ["sales.create"],
});

const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

async function seed(withCatalog = true): Promise<void> {
  const db = getDb();
  await Promise.all(db.tables.map((table) => table.clear()));
  resetCatalogIndex();
  if (!withCatalog) return;
  await db.units.bulkPut([
    { id: "u-piece", nom: "pièce", decimale: false, actif: true },
    { id: "u-kg", nom: "kg", decimale: true, actif: true },
  ]);
  await db.products.bulkPut([
    {
      id: "p1",
      nom: "Savon Lux",
      categoryId: null,
      unitId: "u-piece",
      supplierId: null,
      prixVente: 2_500,
      seuilAlerte: 5,
      codeBarres: "6001234567890",
      actif: true,
    },
    {
      id: "p2",
      nom: "Riz en vrac",
      categoryId: null,
      unitId: "u-kg",
      supplierId: null,
      prixVente: 12_000,
      seuilAlerte: 5,
      codeBarres: null,
      actif: true,
    },
  ]);
  await db.packagings.put({
    id: "k1",
    productId: "p1",
    nom: "Carton",
    quantiteBase: 24,
    prixVente: 58_000,
    codeBarres: null,
    actif: true,
  });
  await db.stock.bulkPut([
    { productId: "p1", quantite: 34 },
    { productId: "p2", quantite: 20 },
  ]);
  await db.customers.put({ id: "k-mariam", nom: "Mariam Camara", telephone: null });
  await db.meta.put({ key: CATALOG_SYNCED_AT, value: "2026-12-02T08:00:00.000Z" });
}

function setup(role: "ADMIN" | "VENDEUR" = "VENDEUR") {
  stubApi({ "GET /api/auth/me": me(role) });
  renderWithProviders(<Harness />);
}

/** Le prix se donne à la vente : la ligne arrive sans prix, on le tape. */
async function givePrice(nom: string, price: string): Promise<void> {
  await userEvent.click(
    screen.getByRole("button", { name: `Changer le prix de ${nom}` }),
  );
  const sheet = await screen.findByRole("dialog");
  const field = within(sheet).getByLabelText(/^Prix de vente/);
  await userEvent.clear(field);
  await userEvent.type(field, price);
  await userEvent.click(within(sheet).getByRole("button", { name: "Appliquer ce prix" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}

async function addSavon(): Promise<void> {
  await userEvent.click(await screen.findByRole("button", { name: "Ajouter Savon Lux" }));
  await givePrice("Savon Lux", "2500");
}

describe("SellScreen", () => {
  beforeEach(() => seed());
  afterEach(() => vi.unstubAllGlobals());

  it("ajoute un article au panier d'un clic, puis le même article cumule", async () => {
    setup();

    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Ajouter Savon Lux" }));

    expect(screen.getByLabelText("Quantité de Savon Lux")).toHaveValue("2");
    expect(plain(screen.getByTestId("cart-total").textContent)).toContain("5 000 GNF");
  });

  it("un carton s'ajoute à son prix de gros, à part de l'unité", async () => {
    setup();

    await userEvent.type(
      await screen.findByRole("textbox", { name: "Nom ou code-barres" }),
      "Savon",
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Ajouter Savon Lux en Carton de 24" }),
    );
    await givePrice("Savon Lux", "58000");

    expect(screen.getByText(/\/ Carton de 24/, { selector: "span" })).toBeInTheDocument();
    expect(plain(screen.getByTestId("cart-total").textContent)).toContain("58 000 GNF");
  });

  it("tarif gros : le minimum de gros s'applique, le tarif suit la ligne jusqu'à l'envoi", async () => {
    await getDb().products.update("p1", { prixMin: 2_000, prixMinGros: 1_500 });
    resetCatalogIndex();
    setup();

    await userEvent.click(await screen.findByRole("radio", { name: "Gros" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Ajouter Savon Lux" }),
    );
    await givePrice("Savon Lux", "1600");
    expect(screen.getByRole("button", { name: /tarif Gros/ })).toBeInTheDocument();

    // Au détail, 1 600 est sous le minimum (2 000) : un vendeur ne peut pas encaisser.
    await userEvent.click(screen.getByRole("button", { name: /tarif Gros/ }));
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Le minimum est 2 000");
    await userEvent.click(screen.getByRole("button", { name: "Fermer" }));

    // Revenu en gros, la vente passe et part avec son tarif.
    await userEvent.click(screen.getByRole("button", { name: /tarif Détail/ }));
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });
    await userEvent.clear(screen.getByLabelText("Montant donné par le client (GNF)"));
    await userEvent.type(
      screen.getByLabelText("Montant donné par le client (GNF)"),
      "1600",
    );
    await userEvent.click(screen.getByRole("button", { name: /^Valider/ }));
    await screen.findByText("Vente enregistrée");
    const op = (await getDb().outbox.toArray())[0];
    expect(op?.payload).toMatchObject({ lignes: [{ productId: "p1", tarif: "GROS" }] });
  });

  it("un kg accepte la virgule : 1,5 kg à 12 000 = 18 000", async () => {
    setup();

    await userEvent.click(
      await screen.findByRole("button", { name: "Ajouter Riz en vrac" }),
    );
    await givePrice("Riz en vrac", "12000");
    const field = screen.getByLabelText("Quantité de Riz en vrac");
    await userEvent.clear(field);
    await userEvent.type(field, "1,5");

    expect(plain(screen.getByTestId("cart-total").textContent)).toContain("18 000 GNF");
  });

  it("une pièce refuse la virgule", async () => {
    setup();

    await userEvent.click(
      await screen.findByRole("button", { name: "Ajouter Savon Lux" }),
    );
    const field = screen.getByLabelText("Quantité de Savon Lux");
    await userEvent.clear(field);
    await userEvent.type(field, "2,5");

    expect(field).toHaveValue("25");
  });

  it("un code-barres tapé puis Entrée ajoute l'article (scanner USB)", async () => {
    setup();

    await userEvent.type(
      await screen.findByRole("textbox", { name: "Nom ou code-barres" }),
      "6001234567890{Enter}",
    );

    expect(await screen.findByLabelText("Quantité de Savon Lux")).toBeInTheDocument();
  });

  it("retirer la dernière ligne vide le panier et fait disparaître « Encaisser »", async () => {
    setup();

    await userEvent.click(
      await screen.findByRole("button", { name: "Ajouter Savon Lux" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Retirer Savon Lux" }));

    expect(screen.getByText("Scannez un article")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Encaisser" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Vendre" })).toBeInTheDocument();
  });

  it("encaisse en espèces avec la monnaie : vente, stock et file d'attente écrits ensemble", async () => {
    setup();

    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });
    await userEvent.clear(screen.getByLabelText("Montant donné par le client (GNF)"));
    await userEvent.type(
      screen.getByLabelText("Montant donné par le client (GNF)"),
      "5000",
    );
    expect(
      plain(screen.getByText("Monnaie à rendre").parentElement?.textContent ?? null),
    ).toContain("Monnaie à rendre2 500 GNF");
    await userEvent.click(screen.getByRole("button", { name: /^Valider/ }));

    expect(await screen.findByText("Vente enregistrée")).toBeInTheDocument();
    expect(plain(screen.getByText("Rendu").parentElement?.textContent ?? null)).toContain(
      "2 500 GNF",
    );
    const db = getDb();
    expect(await db.sales.count()).toBe(1);
    expect((await db.stock.get("p1"))?.quantite).toBe(33);
    expect((await db.outbox.toArray())[0]).toMatchObject({
      type: "sale.create",
      userId: "u1",
      deviceId: "d1",
    });
  });

  it("à crédit sans client : refusé ; avec un client : enregistré avec le reste dû", async () => {
    setup();

    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });
    const montant = screen.getByLabelText("Montant donné par le client (GNF)");
    await userEvent.clear(montant);
    await userEvent.clear(montant);
    await userEvent.type(montant, "1000");
    await userEvent.click(screen.getByRole("button", { name: /^Valider/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choisissez le client pour vendre à crédit.",
    );
    expect(await getDb().sales.count()).toBe(0);

    await userEvent.click(screen.getByRole("button", { name: "Mariam Camara" }));
    await userEvent.click(screen.getByRole("button", { name: /^Valider/ }));

    expect(await screen.findByText("Vente enregistrée")).toBeInTheDocument();
    expect(
      plain(screen.getByText("Reste dû").parentElement?.textContent ?? null),
    ).toContain("1 500 GNF");
    expect((await getDb().sales.toArray())[0]).toMatchObject({
      customerId: "k-mariam",
      resteDu: 1_500,
    });
  });

  it("crée un client pendant la vente, sans réseau, et le vend à crédit", async () => {
    setup();

    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });
    const montant = screen.getByLabelText("Montant donné par le client (GNF)");
    await userEvent.clear(montant);
    await userEvent.clear(montant);
    await userEvent.type(montant, "500");
    await userEvent.click(screen.getByRole("button", { name: /Choisir un client/ }));
    await userEvent.type(await screen.findByRole("searchbox"), "Fodé Bah");
    await userEvent.click(
      await screen.findByRole("button", { name: /Créer « Fodé Bah »/ }),
    );
    await userEvent.click(screen.getByRole("button", { name: /^Valider/ }));

    expect(await screen.findByText("Vente enregistrée")).toBeInTheDocument();
    const db = getDb();
    const customer = (await db.customers.toArray()).find((c) => c.nom === "Fodé Bah");
    expect(customer).toBeDefined();
    const ops = await db.outbox.toArray();
    expect(ops.map((o) => o.type)).toEqual(["customer.create", "sale.create"]);
    expect(ops[1]?.payload).toMatchObject({ customerId: customer?.id });
  });

  it("« Nouveau client » : nom et téléphone, le client est choisi et mis en file", async () => {
    setup();

    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });
    const montant = screen.getByLabelText("Montant donné par le client (GNF)");
    await userEvent.clear(montant);
    await userEvent.clear(montant);
    await userEvent.type(montant, "500");
    await userEvent.click(screen.getByRole("button", { name: "Nouveau client" }));
    const sheet = await screen.findByRole("dialog");
    await userEvent.type(within(sheet).getByLabelText("Nom *"), "Kadiatou Sylla");
    await userEvent.type(
      within(sheet).getByLabelText("Téléphone (facultatif)"),
      "622 00 11 22",
    );
    await userEvent.click(within(sheet).getByRole("button", { name: "Créer le client" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Kadiatou Sylla" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // Créer le client ne valide pas la vente : on est toujours sur l'encaissement.
    expect(screen.getByRole("heading", { name: "Encaisser" })).toBeInTheDocument();
    const queued = await getDb().outbox.toArray();
    expect(queued.map((item) => item.type)).toEqual(["customer.create"]);
    const [op] = queued;
    expect(op?.type).toBe("customer.create");
    expect(op?.payload).toMatchObject({
      nom: "Kadiatou Sylla",
      telephone: "+224622001122",
    });
  });

  it("« Nouveau client » : un téléphone déjà connu est signalé et rien n'est créé", async () => {
    setup();
    await getDb().customers.put({
      id: "k-fode",
      nom: "Fodé Diallo",
      telephone: "628 11 22 33",
    });

    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });
    const montant = screen.getByLabelText("Montant donné par le client (GNF)");
    await userEvent.clear(montant);
    await userEvent.clear(montant);
    await userEvent.type(montant, "500");
    await userEvent.click(await screen.findByRole("button", { name: "Nouveau client" }));
    const sheet = await screen.findByRole("dialog");
    await userEvent.type(within(sheet).getByLabelText("Nom *"), "Autre Fodé");
    await userEvent.type(
      within(sheet).getByLabelText("Téléphone (facultatif)"),
      "62811 2233",
    );

    expect(within(sheet).getByRole("alert")).toHaveTextContent(
      "Ce numéro est déjà celui de Fodé Diallo.",
    );
    expect(within(sheet).getByRole("button", { name: "Créer le client" })).toBeDisabled();
    expect(await getDb().outbox.count()).toBe(0);
  });

  it("paiement partagé : espèces et Orange Money", async () => {
    setup();

    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });
    await userEvent.click(
      screen.getByRole("button", { name: "Partager avec un autre moyen" }),
    );
    await userEvent.type(screen.getByLabelText("Montant 2 (GNF)"), "1000");
    await userEvent.click(screen.getByRole("button", { name: /^Valider/ }));

    await screen.findByText("Vente enregistrée");
    const sale = (await getDb().sales.toArray())[0];
    expect(sale?.paiements).toEqual([
      { moyen: "ESPECES", montant: 1_500 },
      { moyen: "ORANGE_MONEY", montant: 1_000 },
    ]);
  });

  it("seul l'admin voit la remise", async () => {
    setup("VENDEUR");
    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });
    expect(screen.queryByLabelText("Remise (GNF)")).not.toBeInTheDocument();
  });

  it("l'admin applique une remise : le total baisse", async () => {
    setup("ADMIN");

    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });
    await userEvent.type(screen.getByLabelText("Remise (GNF)"), "500");
    await userEvent.click(screen.getByRole("button", { name: "Exact" }));
    await userEvent.click(screen.getByRole("button", { name: /^Valider/ }));

    await screen.findByText("Vente enregistrée");
    expect((await getDb().sales.toArray())[0]).toMatchObject({
      remise: 500,
      total: 2_000,
    });
  });

  it("espèces : le montant donné est déjà le total, on valide sans rien taper", async () => {
    setup();
    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });

    const montant = screen.getByLabelText("Montant donné par le client (GNF)");
    expect((montant as HTMLInputElement).value.replace(/\D/g, "")).toBe("2500");
    await userEvent.click(screen.getByRole("button", { name: /^Valider/ }));

    await screen.findByText("Vente enregistrée");
    expect((await getDb().sales.toArray())[0]).toMatchObject({ total: 2_500 });
  });

  it("espèces : le montant suit la remise de l'admin tant qu'il n'est pas tapé", async () => {
    setup("ADMIN");
    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });

    await userEvent.type(screen.getByLabelText("Remise (GNF)"), "500");
    const montant = screen.getByLabelText("Montant donné par le client (GNF)");
    expect((montant as HTMLInputElement).value.replace(/\D/g, "")).toBe("2000");
    await userEvent.click(screen.getByRole("button", { name: /^Valider/ }));

    await screen.findByText("Vente enregistrée");
    expect((await getDb().sales.toArray())[0]).toMatchObject({
      remise: 500,
      total: 2_000,
    });
  });

  it("espèces : un montant tapé plus petit que le total reste possible (crédit)", async () => {
    setup();
    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await screen.findByRole("heading", { name: "Encaisser" });

    const montant = screen.getByLabelText("Montant donné par le client (GNF)");
    await userEvent.clear(montant);
    await userEvent.type(montant, "1000");
    expect((montant as HTMLInputElement).value.replace(/\D/g, "")).toBe("1000");
    expect((await screen.findAllByText(/crédit/i)).length).toBeGreaterThan(0);
  });

  it("« Nouvelle vente » vide le panier et le stock affiché est à jour", async () => {
    setup();

    await addSavon();
    await userEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    await userEvent.click(await screen.findByRole("button", { name: "Exact" }));
    await userEvent.click(await screen.findByRole("button", { name: /^Valider/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Nouvelle vente" }));

    expect(await screen.findByText("Scannez un article")).toBeInTheDocument();
    // Le stock se lit dans les résultats de recherche : il est relu après la vente.
    await userEvent.type(
      screen.getByRole("textbox", { name: "Nom ou code-barres" }),
      "Savon",
    );
    await waitFor(() => expect(screen.getAllByText(/Stock : 33/)).toHaveLength(1));
  });
});

describe("SellScreen sans catalogue", () => {
  beforeEach(() => seed(false));
  afterEach(() => vi.unstubAllGlobals());

  it("explique qu'il faut une première connexion", async () => {
    setup();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Le catalogue n'est pas encore copié sur cet appareil.",
    );
  });
});
