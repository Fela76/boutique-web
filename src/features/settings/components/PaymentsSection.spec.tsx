import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { boutiqueFixture } from "../lib/fixtures";
import { PaymentsSection } from "./PaymentsSection";

vi.mock("@/lib/auth/use-current-user", async () => {
  const { adminFixture } = await import("../lib/fixtures");
  return { useCurrentUser: () => ({ data: adminFixture }) };
});

describe("PaymentsSection", () => {
  it("désactive un moyen et l'enregistre", async () => {
    const user = userEvent.setup();
    const { calls } = stubApi({
      "GET /api/boutique": boutiqueFixture,
      "PATCH /api/boutique": {
        ...boutiqueFixture,
        moyensPaiement: ["ESPECES", "MTN_MOMO"],
      },
    });
    renderWithProviders(<PaymentsSection />);

    await user.click(await screen.findByRole("switch", { name: "Orange Money" }));
    await user.click(await screen.findByRole("button", { name: "Enregistrer" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({
        moyensPaiement: ["ESPECES", "MTN_MOMO"],
      }),
    );
  });

  it("le dernier moyen actif ne peut pas être coupé", async () => {
    const user = userEvent.setup();
    stubApi({
      "GET /api/boutique": { ...boutiqueFixture, moyensPaiement: ["ESPECES"] },
    });
    renderWithProviders(<PaymentsSection />);

    const cash = await screen.findByRole("switch", { name: "Espèces" });
    expect(cash).toBeDisabled();
    expect(
      screen.getByText("Gardez au moins un moyen de paiement actif."),
    ).toBeInTheDocument();
    await user.click(cash);
    expect(screen.queryByRole("button", { name: "Enregistrer" })).not.toBeInTheDocument();
  });

  it("enregistre le numéro marchand", async () => {
    const user = userEvent.setup();
    const { calls } = stubApi({
      "GET /api/boutique": boutiqueFixture,
      "PATCH /api/boutique": { ...boutiqueFixture, numeroMarchand: "622111111" },
    });
    renderWithProviders(<PaymentsSection />);

    await user.type(await screen.findByLabelText("Numéro marchand"), "622111111");
    await user.click(await screen.findByRole("button", { name: "Enregistrer" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({
        numeroMarchand: "622111111",
      }),
    );
  });
});
