import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { ForgotPasswordScreen } from "./ForgotPasswordScreen";

const REPONSE = { message: "Si un compte correspond…" };

async function submit(text: string): Promise<void> {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Identifiant ou e-mail"), text);
  await user.click(screen.getByRole("button", { name: "Recevoir un lien" }));
}

describe("ForgotPasswordScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("demande un identifiant ou un e-mail, avec un lien de retour à la connexion", () => {
    stubApi({});
    renderWithProviders(<ForgotPasswordScreen />);
    expect(
      screen.getByRole("heading", { name: "Mot de passe oublié" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Identifiant ou e-mail")).toHaveAttribute(
      "autocapitalize",
      "none",
    );
    expect(screen.getByRole("link", { name: /Retour à la connexion/ })).toHaveAttribute(
      "href",
      "/connexion",
    );
  });

  it("envoie la demande, puis affiche le message identique pour tout le monde", async () => {
    const { calls } = stubApi({ "POST /api/auth/forgot-password": REPONSE });
    renderWithProviders(<ForgotPasswordScreen />);
    await submit("Patron@Exemple.com");
    expect(
      await screen.findByText(
        "Si un compte correspond, un e-mail vient d'être envoyé. Pensez à regarder dans les spams.",
      ),
    ).toBeInTheDocument();
    expect(calls[0]?.body).toEqual({ identifiant: "patron@exemple.com" });
    expect(screen.getByText(/Vous êtes vendeur/)).toBeInTheDocument();
  });

  it("pendant l'envoi : « Envoi en cours… », bouton bloqué, sans erreur si la réponse tarde", async () => {
    let release: (value: Response) => void = () => undefined;
    stubApi({
      "POST /api/auth/forgot-password": () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }) as unknown as Response,
    });
    // Le faux serveur renvoie une promesse : on la fait suivre via fetch.
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            release = resolve;
          }),
      ),
    );
    renderWithProviders(<ForgotPasswordScreen />);
    await submit("622000111");
    expect(await screen.findByRole("button", { name: "Envoi en cours…" })).toBeDisabled();
    expect(screen.getByText(/jusqu'à une minute/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    release(
      new Response(JSON.stringify({ success: true, data: REPONSE, meta: {} }), {
        status: 200,
      }),
    );
    expect(await screen.findByText(/Si un compte correspond/)).toBeInTheDocument();
  });

  it("trop de demandes : message clair", async () => {
    stubApi({
      "POST /api/auth/forgot-password": apiError(429, "THROTTLED", "ThrottlerException"),
    });
    renderWithProviders(<ForgotPasswordScreen />);
    await submit("622000111");
    expect(await screen.findByRole("alert")).toHaveTextContent("Trop de demandes");
  });

  it("refuse un champ trop court avant d'appeler l'API", async () => {
    const { calls } = stubApi({});
    renderWithProviders(<ForgotPasswordScreen />);
    await submit("ab");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });
});
