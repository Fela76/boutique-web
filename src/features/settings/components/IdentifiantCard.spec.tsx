import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { IdentifiantCard } from "./IdentifiantCard";

const me = {
  id: "u1",
  nom: "Fatou",
  identifiant: "fatou.bah",
  telephone: null,
  photoUrl: null,
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [],
};

async function fill(identifiant: string, motDePasse: string): Promise<void> {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Nouvel identifiant"), identifiant);
  await user.type(screen.getByLabelText("Mot de passe actuel"), motDePasse);
  await user.click(screen.getByRole("button", { name: "Changer l’identifiant" }));
}

describe("IdentifiantCard", () => {
  it("prévient que la prochaine connexion se fera avec le nouvel identifiant", () => {
    stubApi({});
    renderWithProviders(<IdentifiantCard identifiant="fatou.bah" />);
    expect(
      screen.getByText(/Votre prochaine connexion se fera avec le nouvel identifiant/),
    ).toBeInTheDocument();
    expect(screen.getByText("Identifiant actuel : fatou.bah")).toBeInTheDocument();
  });

  it("un identifiant clavier lettres, sans majuscule automatique", () => {
    stubApi({});
    renderWithProviders(<IdentifiantCard identifiant="x" />);
    const field = screen.getByLabelText("Nouvel identifiant");
    expect(field).toHaveAttribute("type", "text");
    expect(field).toHaveAttribute("autocapitalize", "none");
  });

  it("envoie le mot de passe actuel et confirme", async () => {
    const { calls } = stubApi({
      "POST /api/auth/me/identifiant": { ...me, identifiant: "fatou2" },
    });
    renderWithProviders(<IdentifiantCard identifiant="fatou.bah" />);
    await fill("fatou2", "secret-1");
    expect(await screen.findByText(/Connectez-vous avec « fatou2 »/)).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({
      identifiant: "fatou2",
      motDePasse: "secret-1",
    });
  });

  it("dit si l'identifiant est déjà pris", async () => {
    stubApi({
      "POST /api/auth/me/identifiant": apiError(409, "IDENTIFIANT_ALREADY_USED", "pris"),
    });
    renderWithProviders(<IdentifiantCard identifiant="fatou.bah" />);
    await fill("moussa", "secret-1");
    expect(
      await screen.findByText(
        "Cet identifiant est déjà utilisé. Choisissez-en un autre.",
      ),
    ).toBeInTheDocument();
  });

  it("dit si le mot de passe est faux", async () => {
    stubApi({ "POST /api/auth/me/identifiant": apiError(403, "WRONG_PASSWORD", "faux") });
    renderWithProviders(<IdentifiantCard identifiant="fatou.bah" />);
    await fill("moussa", "mauvais-1");
    expect(await screen.findByText("Mot de passe incorrect.")).toBeInTheDocument();
  });
});
