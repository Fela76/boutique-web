import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { ImportScreen } from "./ImportScreen";

const simulation = {
  simulation: true,
  lignes: 3,
  valides: 2,
  importes: 0,
  erreurs: [{ ligne: 4, produit: "Mauvais", message: "Unité « planche » inconnue." }],
};
const imported = { ...simulation, simulation: false, importes: 2 };

const csv = () =>
  new File(["Nom;Unité;Prix\nEau;pièce;1000"], "produits.csv", { type: "text/csv" });

/** Le champ de fichier est caché derrière un bouton : on lui donne le fichier directement. */
async function pick(file: File): Promise<void> {
  await userEvent.upload(screen.getByLabelText("Fichier à importer"), file);
}

describe("ImportScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("propose le modèle à télécharger et un seul bouton tant qu'aucun fichier n'est choisi", () => {
    stubApi({});
    renderWithProviders(<ImportScreen />);

    expect(screen.getByRole("link", { name: "Télécharger le modèle" })).toHaveAttribute(
      "href",
      "/api/products/import/template",
    );
    expect(screen.getByRole("button", { name: "Vérifier le fichier" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Importer \d/ })).not.toBeInTheDocument();
  });

  it("vérifie d'abord (simulation), sans rien enregistrer, et montre les lignes refusées", async () => {
    const { calls } = stubApi({ "POST /api/products/import": simulation });
    renderWithProviders(<ImportScreen />);
    await pick(csv());
    expect(screen.getByText("produits.csv")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Vérifier le fichier" }));

    const report = await screen.findByRole("region", { name: "Rapport d'import" });
    expect(within(report).getByText("2 lignes valides sur 3.")).toBeInTheDocument();
    expect(within(report).getByText("Rien enregistré")).toBeInTheDocument();
    expect(within(report).getByText("1 ligne refusée")).toBeInTheDocument();
    expect(within(report).getByText("Ligne 4 · Mauvais")).toBeInTheDocument();
    expect(within(report).getByText("Unité « planche » inconnue.")).toBeInTheDocument();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("/api/products/import?simulation=true");
    expect(calls[0]?.body).toEqual({ fichier: expect.any(File) });
  });

  it("propose d'importer les lignes valides, puis montre le résultat et un lien vers les produits", async () => {
    const { calls } = stubApi({
      "POST /api/products/import": (call) =>
        call.url.includes("simulation=true") ? simulation : imported,
    });
    renderWithProviders(<ImportScreen />);
    await pick(csv());
    await userEvent.click(screen.getByRole("button", { name: "Vérifier le fichier" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Importer 2 produits" }),
    );

    expect(
      await screen.findByText("2 produits importés sur 3 lignes."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir les produits" })).toHaveAttribute(
      "href",
      "/produits",
    );
    expect(calls.map((call) => call.url)).toEqual([
      "/api/products/import?simulation=true",
      "/api/products/import?simulation=false",
    ]);
    expect(screen.queryByRole("button", { name: /Importer \d/ })).not.toBeInTheDocument();
  });

  it("ne propose pas d'importer quand aucune ligne n'est valide", async () => {
    stubApi({
      "POST /api/products/import": {
        ...simulation,
        valides: 0,
        erreurs: simulation.erreurs,
      },
    });
    renderWithProviders(<ImportScreen />);
    await pick(csv());
    await userEvent.click(screen.getByRole("button", { name: "Vérifier le fichier" }));

    expect(await screen.findByText("Aucune ligne valide sur 3.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Importer \d/ })).not.toBeInTheDocument();
  });

  it("choisir un autre fichier efface le rapport : on ne peut pas importer un fichier non vérifié", async () => {
    stubApi({ "POST /api/products/import": simulation });
    renderWithProviders(<ImportScreen />);
    await pick(csv());
    await userEvent.click(screen.getByRole("button", { name: "Vérifier le fichier" }));
    await screen.findByRole("region", { name: "Rapport d'import" });

    await pick(new File(["autre"], "autre.csv", { type: "text/csv" }));

    expect(
      screen.queryByRole("region", { name: "Rapport d'import" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Importer \d/ })).not.toBeInTheDocument();
  });

  it("montre le message de l'API quand le fichier est inutilisable", async () => {
    stubApi({
      "POST /api/products/import": apiError(
        400,
        "BAD_REQUEST",
        "Colonne obligatoire manquante : « Unité ». Téléchargez le modèle.",
      ),
    });
    renderWithProviders(<ImportScreen />);
    await pick(csv());
    await userEvent.click(screen.getByRole("button", { name: "Vérifier le fichier" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Colonne obligatoire manquante",
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Vérifier le fichier" })).toBeEnabled(),
    );
  });

  it("une panne du serveur donne un message générique, pas un détail technique", async () => {
    stubApi({ "POST /api/products/import": new Response("oups", { status: 500 }) });
    renderWithProviders(<ImportScreen />);
    await pick(csv());
    await userEvent.click(screen.getByRole("button", { name: "Vérifier le fichier" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Une erreur est survenue. Réessayez.",
    );
  });
});
