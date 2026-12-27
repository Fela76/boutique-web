import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { ResetPasswordScreen } from "./ResetPasswordScreen";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const NO_CONTENT = new Response(null, { status: 204 });

function openWith(hash: string): void {
  window.history.replaceState(null, "", `/reinitialiser-mot-de-passe${hash}`);
}

async function fillAndSubmit(password = "nouveau-mdp-2"): Promise<void> {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Nouveau mot de passe"), password);
  await user.type(screen.getByLabelText("Confirmer"), password);
  await user.click(screen.getByRole("button", { name: "Changer le mot de passe" }));
}

describe("ResetPasswordScreen", () => {
  beforeEach(() => replace.mockReset());
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it("lit le jeton dans le fragment puis le retire de l'adresse", async () => {
    const { calls } = stubApi({ "POST /api/auth/reset-password/check": NO_CONTENT });
    openWith("#jeton=secret-abc_123");
    renderWithProviders(<ResetPasswordScreen />);
    expect(await screen.findByLabelText("Nouveau mot de passe")).toBeInTheDocument();
    expect(window.location.hash).toBe("");
    expect(window.location.href).not.toContain("secret-abc_123");
    expect(calls[0]?.body).toEqual({ jeton: "secret-abc_123" });
    expect(document.cookie).not.toContain("secret-abc_123");
    expect(JSON.stringify({ ...localStorage })).not.toContain("secret-abc_123");
  });

  it("change le mot de passe puis retourne à la connexion avec un message", async () => {
    const { calls } = stubApi({
      "POST /api/auth/reset-password/check": NO_CONTENT,
      "POST /api/auth/reset-password": NO_CONTENT,
    });
    openWith("#jeton=secret-abc_123");
    renderWithProviders(<ResetPasswordScreen />);
    await fillAndSubmit();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/connexion?mdp=1"));
    expect(calls.at(-1)?.body).toEqual({
      jeton: "secret-abc_123",
      nouveauMotDePasse: "nouveau-mdp-2",
    });
  });

  it("lien absent : message clair et bouton pour en recevoir un nouveau, sans appel", async () => {
    const { calls } = stubApi({});
    openWith("");
    renderWithProviders(<ResetPasswordScreen />);
    expect(await screen.findByText("Lien expiré ou déjà utilisé")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Recevoir un nouveau lien" }),
    ).toHaveAttribute("href", "/mot-de-passe-oublie");
    expect(calls).toHaveLength(0);
  });

  it("lien expiré (410) : même écran", async () => {
    stubApi({
      "POST /api/auth/reset-password/check": apiError(
        410,
        "RESET_LINK_INVALID",
        "expiré",
      ),
    });
    openWith("#jeton=vieux");
    renderWithProviders(<ResetPasswordScreen />);
    expect(await screen.findByText("Lien expiré ou déjà utilisé")).toBeInTheDocument();
    expect(screen.queryByLabelText("Nouveau mot de passe")).not.toBeInTheDocument();
  });

  it("lien utilisé entre-temps : l'envoi bascule sur l'écran du lien invalide", async () => {
    stubApi({
      "POST /api/auth/reset-password/check": NO_CONTENT,
      "POST /api/auth/reset-password": apiError(
        410,
        "RESET_LINK_INVALID",
        "déjà utilisé",
      ),
    });
    openWith("#jeton=x");
    renderWithProviders(<ResetPasswordScreen />);
    await fillAndSubmit();
    expect(await screen.findByText("Lien expiré ou déjà utilisé")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("deux mots de passe différents : refusé sans appel", async () => {
    const { calls } = stubApi({ "POST /api/auth/reset-password/check": NO_CONTENT });
    openWith("#jeton=x");
    renderWithProviders(<ResetPasswordScreen />);
    const user = userEvent.setup();
    await user.type(
      await screen.findByLabelText("Nouveau mot de passe"),
      "nouveau-mdp-2",
    );
    await user.type(screen.getByLabelText("Confirmer"), "autre-mdp-3");
    await user.click(screen.getByRole("button", { name: "Changer le mot de passe" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("ne sont pas identiques");
    expect(calls).toHaveLength(1);
  });
});
