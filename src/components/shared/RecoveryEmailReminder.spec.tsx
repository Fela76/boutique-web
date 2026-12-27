import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { RecoveryEmailReminder } from "./RecoveryEmailReminder";

const me = (role: "ADMIN" | "VENDEUR") => ({
  id: "u1",
  nom: "Fatou",
  identifiant: "fatou",
  telephone: null,
  photoUrl: null,
  role,
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [],
});
const AUCUN = { email: null, enAttente: null, codeExpireLe: null };

describe("RecoveryEmailReminder", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("patron sans e-mail vérifié : rappel qui mène au profil", async () => {
    stubApi({ "GET /api/auth/me": me("ADMIN"), "GET /api/auth/me/email": AUCUN });
    renderWithProviders(<RecoveryEmailReminder />);
    const link = await screen.findByRole("link");
    expect(link).toHaveTextContent(
      "Ajoutez un e-mail pour pouvoir récupérer votre mot de passe.",
    );
    expect(link).toHaveAttribute("href", "/reglages/profil");
  });

  it("e-mail déjà vérifié : rien", async () => {
    stubApi({
      "GET /api/auth/me": me("ADMIN"),
      "GET /api/auth/me/email": { ...AUCUN, email: "patron@exemple.com" },
    });
    renderWithProviders(<RecoveryEmailReminder />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("vendeur : rien, et aucune demande d'e-mail à l'API", async () => {
    const { calls } = stubApi({ "GET /api/auth/me": me("VENDEUR") });
    renderWithProviders(<RecoveryEmailReminder />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(calls.some((c) => c.url.includes("/auth/me/email"))).toBe(false);
  });

  it("erreur de l'API : rien d'affiché", async () => {
    stubApi({
      "GET /api/auth/me": me("ADMIN"),
      "GET /api/auth/me/email": apiError(403, "EMAIL_NOT_ALLOWED", "non"),
    });
    renderWithProviders(<RecoveryEmailReminder />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
