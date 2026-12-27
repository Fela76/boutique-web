import "fake-indexeddb/auto";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/offline/db";
import { SHOP_SETTINGS } from "@/lib/offline/shop-settings-key";
import type { NameSuggestion } from "@/lib/suggestions/search";
import { renderWithProviders } from "@/test/render";
import { NameSuggestInput } from "./NameSuggestInput";

const catalog = vi.hoisted(() => ({
  existing: [] as { nom: string; cat: string | null }[],
}));
vi.mock("@/lib/offline/local-catalog", () => ({
  loadCatalogIndex: () =>
    Promise.resolve({
      query: () => ({
        items: catalog.existing.map((item) => ({
          product: {
            nom: item.nom,
            actif: true,
            categoryId: item.cat === null ? null : "c1",
          },
        })),
        total: catalog.existing.length,
      }),
      category: () => ({ id: "c1", nom: "Divers", actif: true }),
    }),
}));

async function setProfile(profil: "GENERAL" | "ELECTRONIQUE" | null): Promise<void> {
  const db = getDb();
  await Promise.all(db.tables.map((table) => table.clear()));
  if (profil === null) return;
  await db.meta.put({
    key: SHOP_SETTINGS,
    value: JSON.stringify({ nom: "Boutik", plafondRemisePct: 0, profil }),
  });
}

function Harness({ onPick }: { onPick: (s: NameSuggestion) => void }) {
  const [nom, setNom] = useState("");
  return (
    <form onSubmit={(event) => event.preventDefault()}>
      <label htmlFor="nom">Nom</label>
      <NameSuggestInput
        id="nom"
        value={nom}
        onChange={setNom}
        onPick={(suggestion) => {
          setNom(suggestion.nom);
          onPick(suggestion);
        }}
      />
    </form>
  );
}

async function setup(profil: "GENERAL" | "ELECTRONIQUE" | null) {
  await setProfile(profil);
  const onPick = vi.fn();
  renderWithProviders(<Harness onPick={onPick} />);
  return { onPick, input: screen.getByLabelText("Nom") as HTMLInputElement };
}

describe("NameSuggestInput", () => {
  beforeEach(() => {
    catalog.existing = [];
  });

  it("boutique électronique : propose des noms dès deux lettres", async () => {
    const { input } = await setup("ELECTRONIQUE");
    await userEvent.type(input, "c");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await userEvent.type(input, "har");
    const options = await screen.findAllByRole("option");
    expect(options.length).toBeGreaterThan(0);
    expect(options.length).toBeLessThanOrEqual(6);
    expect(input).toHaveAttribute("aria-expanded", "true");
  });

  it("toucher une suggestion remplit le nom et prévient le parent avec sa catégorie", async () => {
    const { input, onPick } = await setup("ELECTRONIQUE");
    await userEvent.type(input, "chargeur sams");
    await userEvent.click(
      await screen.findByRole("option", { name: /Chargeur Samsung 25 W/ }),
    );
    expect(input.value).toBe("Chargeur Samsung 25 W");
    expect(onPick).toHaveBeenCalledWith(
      expect.objectContaining({
        nom: "Chargeur Samsung 25 W",
        categorie: "Accessoires téléphone",
      }),
    );
    // Le nom reste modifiable, et la liste est fermée après le choix.
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await userEvent.type(input, "s");
    expect(input.value).toBe("Chargeur Samsung 25 Ws");
  });

  it("clavier : flèches, Entrée valide, Échap ferme sans valider", async () => {
    const { input, onPick } = await setup("ELECTRONIQUE");
    await userEvent.type(input, "ampoule");
    await screen.findByRole("listbox");
    // Entrée sans choix actif ne choisit rien (le formulaire garde son comportement).
    await userEvent.keyboard("{Enter}");
    expect(onPick).not.toHaveBeenCalled();

    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    const second = screen.getAllByRole("option")[1];
    expect(second).toHaveAttribute("aria-selected", "true");
    expect(input).toHaveAttribute("aria-activedescendant", second?.id);
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(input.value).toMatch(/^Ampoule/);

    await userEvent.clear(input);
    await userEvent.type(input, "ampoule");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(onPick).toHaveBeenCalledTimes(1);
    // Flèche bas : la liste se rouvre.
    await userEvent.keyboard("{ArrowDown}");
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
  });

  it("zones tactiles d'au moins 44 px", async () => {
    const { input } = await setup("ELECTRONIQUE");
    await userEvent.type(input, "chargeur");
    for (const option of await screen.findAllByRole("option")) {
      expect(option.className).toContain("min-h-11");
    }
  });

  it("les produits déjà créés viennent en premier", async () => {
    catalog.existing = [{ nom: "Chargeur maison Fatou", cat: "c1" }];
    const { input } = await setup("ELECTRONIQUE");
    await userEvent.type(input, "chargeur");
    await waitFor(() =>
      expect(screen.getAllByRole("option")[0]).toHaveTextContent("Chargeur maison Fatou"),
    );
    expect(screen.getAllByRole("option")[0]).toHaveTextContent("Déjà dans vos produits");
  });

  it("boutique générale : aucune suggestion, champ ordinaire", async () => {
    const { input } = await setup("GENERAL");
    await userEvent.type(input, "chargeur");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(input).toHaveValue("chargeur");
  });

  it("sans profil connu (copie ancienne ou vide) : aucune suggestion", async () => {
    const { input } = await setup(null);
    await userEvent.type(input, "chargeur");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});
