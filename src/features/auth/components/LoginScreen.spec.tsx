import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { LoginScreen } from "./LoginScreen";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

function respond(status: number, body: unknown): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))),
  );
}

const user = {
  id: "u1",
  nom: "Mariam",
  role: "VENDEUR",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: ["sales.create"],
};

async function fillAndSubmit(): Promise<void> {
  await userEvent.type(screen.getByLabelText("Téléphone ou nom"), "622000000");
  await userEvent.type(screen.getByLabelText("Mot de passe"), "secret1");
  await userEvent.click(screen.getByRole("button", { name: "Se connecter" }));
}

describe("LoginScreen", () => {
  beforeEach(() => replace.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("compte désactivé : la page de connexion le dit clairement", async () => {
    respond(403, {
      success: false,
      error: {
        statusCode: 403,
        code: "ACCOUNT_DISABLED",
        message: "Votre compte est désactivé.",
      },
    });
    renderWithProviders(<LoginScreen />);
    await fillAndSubmit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Votre compte est désactivé. Contactez l'administrateur",
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it("déconnecté parce que le compte a été désactivé : le motif s'affiche dès l'ouverture", () => {
    renderWithProviders(<LoginScreen disabled />);

    expect(screen.getByRole("alert")).toHaveTextContent("Votre compte est désactivé");
  });

  it("appelle /api/login puis ouvre l'accueil", async () => {
    respond(200, { success: true, data: { user }, meta: {} });
    renderWithProviders(<LoginScreen />);
    await fillAndSubmit();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/accueil"));
    expect(fetch).toHaveBeenCalledWith(
      "/api/login",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("envoie vers le changement de mot de passe s'il est provisoire", async () => {
    respond(200, {
      success: true,
      data: { user: { ...user, mustChangePassword: true } },
      meta: {},
    });
    renderWithProviders(<LoginScreen />);
    await fillAndSubmit();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/changer-mot-de-passe"));
  });

  it("affiche un message clair si les identifiants sont faux", async () => {
    respond(401, {
      success: false,
      error: { statusCode: 401, message: "Identifiant ou mot de passe incorrect." },
    });
    renderWithProviders(<LoginScreen />);
    await fillAndSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Identifiant ou mot de passe incorrect.",
    );
  });

  it("affiche le temps d'attente quand le compte est bloqué", async () => {
    respond(429, {
      success: false,
      error: {
        statusCode: 429,
        code: "LOGIN_TEMPORARILY_LOCKED",
        message: "Trop d'essais. Réessayez dans 10 minute(s).",
        details: { retryAfter: 600 },
      },
    });
    renderWithProviders(<LoginScreen />);
    await fillAndSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("10 minute(s)");
  });

  it("prévient quand la session a expiré", () => {
    renderWithProviders(<LoginScreen expired />);
    expect(screen.getByRole("alert")).toHaveTextContent("Votre session a expiré");
  });
});
