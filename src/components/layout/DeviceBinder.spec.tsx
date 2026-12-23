import { useQueryClient } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { keys } from "@/lib/api/query-keys";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { adminFixture } from "@/features/settings/lib/fixtures";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { DeviceBinder } from "./DeviceBinder";

function Probe() {
  const user = useCurrentUser();
  const queryClient = useQueryClient();
  return (
    <>
      <p>{user.data === undefined ? "chargement" : (user.data?.nom ?? "NULL")}</p>
      <button
        type="button"
        onClick={() => void queryClient.refetchQueries({ queryKey: keys.auth.me() })}
      >
        Actualiser
      </button>
    </>
  );
}

describe("DeviceBinder", () => {
  it("ne remplace jamais l'utilisateur chargé par l'écran (régression : « null » sur toute page)", async () => {
    stubApi({ "GET /api/auth/me": { ...adminFixture, deviceId: "d1" } });
    renderWithProviders(
      <>
        <DeviceBinder />
        <Probe />
      </>,
    );
    expect(await screen.findByText(adminFixture.nom)).toBeInTheDocument();
    // Un rechargement de la requête (retour sur la fenêtre, réseau revenu…) ne doit pas vider l'utilisateur.
    await userEvent.click(screen.getByRole("button", { name: "Actualiser" }));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(screen.queryByText("NULL")).not.toBeInTheDocument();
    expect(screen.getByText(adminFixture.nom)).toBeInTheDocument();
  });

  it("relie l'installation quand l'utilisateur n'a pas d'appareil", async () => {
    const { calls } = stubApi({
      "GET /api/auth/me": { ...adminFixture, deviceId: null },
      "POST /api/auth/attach-device": { user: { ...adminFixture, deviceId: "d1" } },
    });
    renderWithProviders(
      <>
        <DeviceBinder />
        <Probe />
      </>,
    );
    await screen.findByText(adminFixture.nom);
    await expect
      .poll(() => calls.some((c) => c.method === "POST"), { timeout: 3000 })
      .toBe(true);
  });
});
