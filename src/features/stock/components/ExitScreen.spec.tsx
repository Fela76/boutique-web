import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, pageOf, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { movement } from "@/test/movement";
import { ExitScreen } from "./ExitScreen";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const savon = {
  id: "p1",
  nom: "Savon Lux",
  unite: { id: "u1", nom: "pièce", decimale: false },
  stock: 34,
  prixAchat: 1800,
  coutRevient: 2000,
};
const riz = {
  id: "p2",
  nom: "Riz en vrac",
  unite: { id: "u2", nom: "kg", decimale: true },
  stock: 12.5,
  prixAchat: 500,
};

function setup(searchParams = "", extra: Record<string, object> = {}) {
  const api = stubApi({
    "GET /api/products": pageOf([savon, riz], { page: 1, total: 2 }),
    "GET /api/products/p1": savon,
    "POST /api/stock/exits": movement({ id: "m9" }),
    ...extra,
  });
  renderWithProviders(
    <NuqsTestingAdapter searchParams={searchParams}>
      <ExitScreen />
    </NuqsTestingAdapter>,
  );
  return api;
}

async function pickProduct(name: string) {
  await userEvent.click(
    screen.getByRole("button", { name: /Choisir un produit|Produit/ }),
  );
  const dialog = await screen.findByRole("dialog");
  await userEvent.click(
    await within(dialog).findByRole("button", { name: new RegExp(name) }),
  );
}

const exitCalls = (calls: { method: string; url: string; body: unknown }[]) =>
  calls.filter((call) => call.method === "POST" && call.url === "/api/stock/exits");

describe("ExitScreen", () => {
  beforeEach(() => push.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("choisir un produit montre son stock et l'unité de la quantité", async () => {
    setup();

    await pickProduct("Savon Lux");

    expect(screen.getByLabelText("Quantité sortie (pièce)")).toBeInTheDocument();
    expect(screen.getByText("Stock 34 pièces")).toBeInTheDocument();
  });

  it("affiche la perte estimée au coût de revient, puis au prix d'achat à défaut", async () => {
    setup();
    await pickProduct("Savon Lux");
    await userEvent.type(screen.getByLabelText(/Quantité sortie/), "3");
    expect(screen.getByText(/Perte estimée/).textContent?.replace(/\s/g, " ")).toBe(
      "Perte estimée 6 000 GNF",
    );

    await pickProduct("Riz en vrac");
    await userEvent.clear(screen.getByLabelText(/Quantité sortie/));
    await userEvent.type(screen.getByLabelText(/Quantité sortie/), "2,5");
    expect(screen.getByText(/Perte estimée/).textContent?.replace(/\s/g, " ")).toBe(
      "Perte estimée 1 250 GNF",
    );
  });

  it("une unité entière n'accepte pas de virgule, une unité décimale oui", async () => {
    setup();
    await pickProduct("Savon Lux");
    const field = screen.getByLabelText(/Quantité sortie/);

    await userEvent.type(field, "2,5");
    expect(field).toHaveValue("25");

    await pickProduct("Riz en vrac");
    await userEvent.clear(screen.getByLabelText(/Quantité sortie/));
    await userEvent.type(screen.getByLabelText(/Quantité sortie/), "2,5");
    expect(screen.getByLabelText(/Quantité sortie/)).toHaveValue("2,5");
  });

  it("envoie la sortie, puis ouvre le mouvement créé", async () => {
    const { calls } = setup();
    await pickProduct("Savon Lux");
    await userEvent.type(screen.getByLabelText(/Quantité sortie/), "3");
    await userEvent.click(screen.getByRole("radio", { name: "Produit endommagé" }));

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la sortie" }));

    await waitFor(() => expect(push).toHaveBeenCalled());
    // L'identifiant de la sortie est créé sur l'appareil, et c'est son mouvement qui s'ouvre.
    const { id, ...sent } = exitCalls(calls)[0]?.body as { id: string };
    expect(push).toHaveBeenCalledWith(`/stock/mouvements/fiche?id=${id}`);
    expect(sent).toEqual({
      productId: "p1",
      quantite: 3,
      motif: "PRODUIT_ENDOMMAGE",
    });
  });

  it("« Autre » demande une précision, qui part avec la sortie", async () => {
    const { calls } = setup();
    await pickProduct("Savon Lux");
    await userEvent.type(screen.getByLabelText(/Quantité sortie/), "1");
    await userEvent.click(screen.getByRole("radio", { name: "Autre" }));

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la sortie" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Précisez le motif.");
    expect(exitCalls(calls)).toEqual([]);

    await userEvent.type(screen.getByLabelText("Précision *"), "Offert à un voisin");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la sortie" }));

    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(exitCalls(calls)[0]?.body).toMatchObject({
      motif: "AUTRE",
      precision: "Offert à un voisin",
    });
  });

  it("rien n'est envoyé sans produit, sans quantité ou sans motif", async () => {
    const { calls } = setup();

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la sortie" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Indiquez le produit et la quantité.",
    );

    await pickProduct("Savon Lux");
    await userEvent.type(screen.getByLabelText(/Quantité sortie/), "2");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la sortie" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Le motif est obligatoire.",
    );

    expect(exitCalls(calls)).toEqual([]);
    expect(push).not.toHaveBeenCalled();
  });

  it("une erreur de l'API est dite, sans quitter l'écran", async () => {
    setup("", {
      "POST /api/stock/exits": apiError(422, "REASON_INVALID", "Précisez le motif."),
    });
    await pickProduct("Savon Lux");
    await userEvent.type(screen.getByLabelText(/Quantité sortie/), "1");
    await userEvent.click(screen.getByRole("radio", { name: "Date dépassée" }));

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la sortie" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Précisez le motif.");
    expect(push).not.toHaveBeenCalled();
  });

  it("arrivé avec ?produit=, le produit est déjà choisi", async () => {
    setup("?produit=p1");

    expect(await screen.findByText("Savon Lux")).toBeInTheDocument();
    expect(await screen.findByLabelText("Quantité sortie (pièce)")).toBeInTheDocument();
  });
});
