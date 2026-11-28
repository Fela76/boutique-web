import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { renderWithProviders } from "@/test/render";
import { AccueilScreen } from "./AccueilScreen";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

let currentUser: SessionUser;
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: currentUser }),
}));

const base: SessionUser = {
  id: "u1",
  nom: "Fatou",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};

describe("AccueilScreen", () => {
  beforeEach(() => replace.mockReset());

  it("salue l'administrateur", () => {
    currentUser = base;
    renderWithProviders(<AccueilScreen />);
    expect(screen.getByText("Bonjour Fatou")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("envoie le vendeur sur la vente : il n'a pas d'accueil", async () => {
    currentUser = {
      ...base,
      role: "VENDEUR",
      permissions: ["sales.create", "reports.read-own"],
    };
    renderWithProviders(<AccueilScreen />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/vente"));
    expect(screen.queryByText(/Bonjour/)).not.toBeInTheDocument();
  });
});
