import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { renderWithProviders } from "@/test/render";
import { MoreScreen } from "./MoreScreen";

const admin: SessionUser = {
  id: "u1",
  nom: "Fatou",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: admin }),
}));
vi.mock("@/components/layout/use-logout", () => ({ useLogout: () => vi.fn() }));
vi.mock("@/components/shared/ConnectionIndicator", () => ({
  ConnectionIndicator: () => <span>En ligne</span>,
}));

describe("MoreScreen (« Plus »)", () => {
  it("le stock d'abord, « Mes paramètres » juste dessous, sans bloc de profil", () => {
    renderWithProviders(<MoreScreen stock={<p>Carte stock</p>} />);

    const settings = screen.getByRole("link", { name: /Mes paramètres/ });
    expect(settings).toHaveAttribute("href", "/reglages");
    expect(
      screen.getByText("Carte stock").compareDocumentPosition(settings) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText("Fatou")).not.toBeInTheDocument();
  });

  it("rien en double : ni les paramètres ni les écrans de la carte stock", () => {
    renderWithProviders(<MoreScreen stock={<p>Carte stock</p>} />);

    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs.filter((href) => href === "/reglages")).toHaveLength(1);
    expect(hrefs).not.toContain("/stock");
    expect(hrefs).toContain("/produits");
  });
});
