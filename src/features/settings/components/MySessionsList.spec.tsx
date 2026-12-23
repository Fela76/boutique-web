import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { MySessionsList } from "./MySessionsList";

const session = (id: string, courant: boolean) => ({
  id,
  appareil: null,
  dernierUsageAt: "2026-12-23T10:00:00.000Z",
  creeeLe: "2026-12-23T09:00:00.000Z",
  courant,
});

describe("MySessionsList", () => {
  it("déconnecte les autres appareils après confirmation", async () => {
    const user = userEvent.setup();
    const { calls } = stubApi({
      "GET /api/auth/me/appareils": [
        session("s1", true),
        session("s2", false),
        session("s3", false),
      ],
      "DELETE /api/auth/me/appareils": new Response(null, { status: 204 }),
    });
    renderWithProviders(<MySessionsList />);

    await user.click(
      await screen.findByRole("button", { name: "Déconnecter les 2 autres appareils" }),
    );
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    await user.click(screen.getByRole("button", { name: "Déconnecter" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE")).toBe(true));
  });

  it("n'offre rien quand il n'y a pas d'autre connexion", async () => {
    stubApi({ "GET /api/auth/me/appareils": [session("s1", true)] });
    renderWithProviders(<MySessionsList />);
    await screen.findByText("Cet appareil");
    expect(screen.queryByRole("button", { name: /Déconnecter/ })).toBeNull();
  });
});
