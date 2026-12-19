import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { boutiqueFixture } from "../lib/fixtures";
import { ShopSection } from "./ShopSection";

vi.mock("@/lib/auth/use-current-user", async () => {
  const { adminFixture } = await import("../lib/fixtures");
  return { useCurrentUser: () => ({ data: adminFixture }) };
});

describe("ShopSection", () => {
  it("« Enregistrer » n'apparaît qu'avec des changements, et n'envoie que ce qui a changé", async () => {
    const user = userEvent.setup();
    const { calls } = stubApi({
      "GET /api/boutique": boutiqueFixture,
      "PATCH /api/boutique": { ...boutiqueFixture, ville: "Conakry" },
    });
    renderWithProviders(<ShopSection />);

    const city = await screen.findByLabelText("Ville");
    expect(screen.queryByRole("button", { name: "Enregistrer" })).not.toBeInTheDocument();

    await user.type(city, "Conakry");
    await user.click(await screen.findByRole("button", { name: "Enregistrer" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ ville: "Conakry" }),
    );
    expect(await screen.findByText("Enregistré")).toBeInTheDocument();
  });

  it("le nom est obligatoire : rien n'est envoyé s'il est vide", async () => {
    const user = userEvent.setup();
    const { calls } = stubApi({ "GET /api/boutique": boutiqueFixture });
    renderWithProviders(<ShopSection />);

    const name = await screen.findByLabelText("Nom de la boutique");
    await user.clear(name);
    await user.click(await screen.findByRole("button", { name: "Enregistrer" }));

    expect(
      await screen.findByText("Le nom de la boutique est obligatoire."),
    ).toBeInTheDocument();
    expect(calls.some((c) => c.method === "PATCH")).toBe(false);
  });

  it("annuler remet les valeurs d'origine", async () => {
    const user = userEvent.setup();
    stubApi({ "GET /api/boutique": boutiqueFixture });
    renderWithProviders(<ShopSection />);

    const city = await screen.findByLabelText("Ville");
    await user.type(city, "Kindia");
    await user.click(await screen.findByRole("button", { name: "Annuler" }));

    expect(screen.getByLabelText("Ville")).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Enregistrer" })).not.toBeInTheDocument();
  });
});
