import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { RecoveryEmailCard } from "./RecoveryEmailCard";

const AUCUN = { email: null, enAttente: null, codeExpireLe: null };
const VERIFIE = { email: "patron@exemple.com", enAttente: null, codeExpireLe: null };
const ATTENTE = {
  email: null,
  enAttente: "patron@exemple.com",
  codeExpireLe: "2026-12-27T10:10:00.000Z",
};

async function requestCode(email: string, password: string): Promise<void> {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Adresse e-mail"), email);
  await user.type(screen.getByLabelText("Mot de passe actuel"), password);
  await user.click(
    screen.getByRole("button", { name: /Envoyer le code|Changer l’adresse/ }),
  );
}

describe("RecoveryEmailCard", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sans e-mail : état « Aucun e-mail enregistré » et formulaire", async () => {
    stubApi({ "GET /api/auth/me/email": AUCUN });
    renderWithProviders(<RecoveryEmailCard />);
    expect(await screen.findByText("Aucun e-mail enregistré")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Envoyer le code" })).toBeInTheDocument();
  });

  it("e-mail vérifié : badge « Vérifié », adresse, et avertissement de changement", async () => {
    stubApi({ "GET /api/auth/me/email": VERIFIE });
    renderWithProviders(<RecoveryEmailCard />);
    expect(await screen.findByText("Vérifié")).toBeInTheDocument();
    expect(screen.getByText("Adresse actuelle : patron@exemple.com")).toBeInTheDocument();
    expect(
      screen.getByText(/message d'avertissement est envoyé à l'ancienne/),
    ).toBeInTheDocument();
  });

  it("envoie la nouvelle adresse avec le mot de passe actuel, puis montre le champ du code", async () => {
    const { calls } = stubApi({
      "GET /api/auth/me/email": AUCUN,
      "POST /api/auth/me/email": ATTENTE,
    });
    renderWithProviders(<RecoveryEmailCard />);
    await screen.findByText("Aucun e-mail enregistré");
    await requestCode("Patron@Exemple.com", "secret-1");
    expect(await screen.findByText("À vérifier")).toBeInTheDocument();
    expect(screen.getByLabelText("Code reçu par e-mail")).toHaveAttribute(
      "inputmode",
      "numeric",
    );
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({
      email: "patron@exemple.com",
      motDePasse: "secret-1",
    });
  });

  it("mauvais mot de passe, adresse déjà prise : messages sous les champs", async () => {
    stubApi({
      "GET /api/auth/me/email": AUCUN,
      "POST /api/auth/me/email": apiError(403, "WRONG_PASSWORD", "faux"),
    });
    renderWithProviders(<RecoveryEmailCard />);
    await screen.findByText("Aucun e-mail enregistré");
    await requestCode("patron@exemple.com", "mauvais-1");
    expect(await screen.findByText("Mot de passe actuel incorrect.")).toBeInTheDocument();
  });

  it("adresse prise par un autre compte", async () => {
    stubApi({
      "GET /api/auth/me/email": AUCUN,
      "POST /api/auth/me/email": apiError(409, "EMAIL_ALREADY_USED", "pris"),
    });
    renderWithProviders(<RecoveryEmailCard />);
    await screen.findByText("Aucun e-mail enregistré");
    await requestCode("patron@exemple.com", "secret-1");
    expect(
      await screen.findByText("Cette adresse est déjà utilisée par un autre compte."),
    ).toBeInTheDocument();
  });

  it("code juste : l'adresse passe à « Vérifié »", async () => {
    const { calls } = stubApi({
      "GET /api/auth/me/email": ATTENTE,
      "POST /api/auth/me/email/verification": VERIFIE,
    });
    renderWithProviders(<RecoveryEmailCard />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Code reçu par e-mail"), "048 213");
    await user.click(screen.getByRole("button", { name: "Vérifier" }));
    expect(await screen.findByText("Vérifié")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ code: "048213" });
  });

  it("mauvais code : dit combien d'essais restent", async () => {
    stubApi({
      "GET /api/auth/me/email": ATTENTE,
      "POST /api/auth/me/email/verification": apiError(
        400,
        "EMAIL_CODE_INVALID",
        "faux",
        {
          restants: 3,
        },
      ),
    });
    renderWithProviders(<RecoveryEmailCard />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Code reçu par e-mail"), "123456");
    await user.click(screen.getByRole("button", { name: "Vérifier" }));
    expect(
      await screen.findByText("Code incorrect. Il vous reste 3 essais."),
    ).toBeInTheDocument();
  });

  it("code expiré : propose d'en envoyer un nouveau", async () => {
    stubApi({
      "GET /api/auth/me/email": ATTENTE,
      "POST /api/auth/me/email/verification": apiError(
        410,
        "EMAIL_CODE_EXPIRED",
        "expiré",
      ),
    });
    renderWithProviders(<RecoveryEmailCard />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Code reçu par e-mail"), "123456");
    await user.click(screen.getByRole("button", { name: "Vérifier" }));
    expect(
      await screen.findByText("Ce code a expiré. Envoyez-en un nouveau."),
    ).toBeInTheDocument();
  });
});
