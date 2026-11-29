import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { FilterableList } from "./FilterableList";
import type { FilterGroup, FilterValues } from "./types";

interface Item {
  id: string;
  nom: string;
}

const groups: FilterGroup[] = [
  {
    id: "etat",
    label: "État du stock",
    options: [
      { value: "FAIBLE", label: "Stock faible" },
      { value: "EPUISE", label: "Épuisé" },
    ],
  },
];

function setup(overrides: Partial<Parameters<typeof FilterableList<Item>>[0]> = {}) {
  const handlers = {
    onSearchChange: vi.fn(),
    onFiltersChange: vi.fn(),
    onSortChange: vi.fn(),
    onClear: vi.fn(),
    onLoadMore: vi.fn(),
    onRetry: vi.fn(),
  };
  renderWithProviders(
    <FilterableList<Item>
      items={[
        { id: "1", nom: "Savon" },
        { id: "2", nom: "Riz" },
      ]}
      total={20}
      status="ready"
      getKey={(item) => item.id}
      renderItem={(item) => <span>{item.nom}</span>}
      searchValue=""
      searchPlaceholder="Nom ou code-barres"
      filterGroups={groups}
      filterValues={{} as FilterValues}
      sortValue="nom-asc"
      sortOptions={[
        { value: "nom-asc", label: "Nom A → Z" },
        { value: "recents", label: "Plus récents" },
      ]}
      hasMore={false}
      loadingMore={false}
      emptyMessage="Aucun produit pour le moment."
      {...handlers}
      {...overrides}
    />,
  );
  return handlers;
}

describe("FilterableList", () => {
  it("montre les éléments et « 2 sur 20 »", () => {
    setup();
    expect(screen.getByText("Savon")).toBeInTheDocument();
    expect(screen.getByText("Riz")).toBeInTheDocument();
    expect(screen.getByText("2 sur 20")).toBeInTheDocument();
  });

  it("transmet la recherche et le tri", async () => {
    const { onSearchChange, onSortChange } = setup();
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Nom ou code-barres" }),
      "s",
    );
    expect(onSearchChange).toHaveBeenCalledWith("s");
    await userEvent.selectOptions(screen.getByRole("combobox"), "recents");
    expect(onSortChange).toHaveBeenCalledWith("recents");
  });

  it("n'affiche « Effacer » que lorsqu'il y a une recherche ou un filtre", () => {
    setup();
    expect(screen.queryByRole("button", { name: "Effacer" })).not.toBeInTheDocument();
  });

  it("« Effacer » vide la recherche et les filtres", async () => {
    const { onClear } = setup({ searchValue: "sav" });
    await userEvent.click(screen.getByRole("button", { name: "Effacer" }));
    expect(onClear).toHaveBeenCalled();
  });

  it("applique les filtres choisis dans la feuille et montre leur nombre", async () => {
    const { onFiltersChange } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Filtres" }));
    const sheet = screen.getByRole("dialog", { name: "Filtres" });
    await userEvent.click(within(sheet).getByRole("button", { name: "Stock faible" }));
    expect(within(sheet).getByRole("button", { name: "Stock faible" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(within(sheet).getByRole("button", { name: "Appliquer" }));

    expect(onFiltersChange).toHaveBeenCalledWith({ etat: "FAIBLE" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("défait un choix en le touchant à nouveau, et « Tout effacer » vide la feuille", async () => {
    const { onFiltersChange } = setup({ filterValues: { etat: "FAIBLE" } });
    expect(screen.getByLabelText("1 filtre actif")).toHaveTextContent("1");

    await userEvent.click(screen.getByRole("button", { name: /Filtres/ }));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByRole("button", { name: "Stock faible" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(within(sheet).getByRole("button", { name: "Stock faible" }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Appliquer" }));
    expect(onFiltersChange).toHaveBeenLastCalledWith({ etat: null });
  });

  it("« Voir plus » charge la page suivante et indique la progression", async () => {
    const { onLoadMore } = setup({ hasMore: true });
    await userEvent.click(screen.getByRole("button", { name: "Voir plus · 2 sur 20" }));
    expect(onLoadMore).toHaveBeenCalled();
  });

  it("montre un chargement, une erreur avec « Réessayer », et deux états vides", async () => {
    setup({ status: "loading", items: [] });
    expect(screen.getByRole("status", { name: "Chargement…" })).toBeInTheDocument();
  });

  it("liste vide sans filtre : le message de l'écran", () => {
    setup({ items: [], total: 0 });
    expect(screen.getByText("Aucun produit pour le moment.")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Effacer les filtres" }),
    ).not.toBeInTheDocument();
  });

  it("liste vide avec un filtre : « Aucun résultat » et un bouton pour effacer", async () => {
    const { onClear } = setup({ items: [], total: 0, searchValue: "zzz" });
    expect(screen.getByText("Aucun résultat pour ces filtres")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Effacer les filtres" }));
    expect(onClear).toHaveBeenCalled();
  });

  it("erreur : message et « Réessayer »", async () => {
    const { onRetry } = setup({ status: "error", items: [] });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Impossible de charger la liste.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(onRetry).toHaveBeenCalled();
  });
});
