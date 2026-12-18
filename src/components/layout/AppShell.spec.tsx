import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { AppShell } from "./AppShell";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/accueil",
  useRouter: () => ({ replace, push: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const me = (mustChangePassword: boolean) => ({
  id: "u2",
  nom: "Mamadou",
  role: "VENDEUR",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword,
  permissions: [...PERMISSION_KEYS],
});

describe("AppShell et mot de passe provisoire", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("n'affiche aucun élément du cadre et ne demande rien d'autre que /auth/me", async () => {
    const api = stubApi({ "GET /api/auth/me": me(true) });

    renderWithProviders(
      <AppShell>
        <p>Contenu</p>
      </AppShell>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/changer-mot-de-passe"));
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByText("Contenu")).not.toBeInTheDocument();
    expect(api.calls.map((call) => call.url)).toEqual(["/api/auth/me"]);
  });
});
