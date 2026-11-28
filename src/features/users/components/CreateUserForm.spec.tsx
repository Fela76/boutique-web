import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { CreateUserForm } from "./CreateUserForm";

function respond(status: number, body: unknown): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))),
  );
}

const created = {
  id: "u2",
  nom: "Mariam Camara",
  identifiant: "622000001",
  role: "VENDEUR",
  actif: true,
  doitChangerMdp: true,
  createdAt: "2026-11-28T10:00:00.000Z",
};

async function fill(): Promise<void> {
  await userEvent.type(screen.getByLabelText("Nom"), "Mariam Camara");
  await userEvent.type(screen.getByLabelText("Identifiant"), "622000001");
  await userEvent.type(screen.getByLabelText("Mot de passe provisoire"), "provisoire1");
  await userEvent.click(screen.getByRole("button", { name: "Créer le compte" }));
}

describe("CreateUserForm", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("propose le rôle Vendeur par défaut", () => {
    renderWithProviders(<CreateUserForm />);
    expect(screen.getByLabelText("Rôle")).toHaveValue("VENDEUR");
  });

  it("envoie le compte à /api/users puis vide le formulaire", async () => {
    respond(201, { success: true, data: created, meta: {} });
    renderWithProviders(<CreateUserForm />);
    await fill();
    await waitFor(() => expect(screen.getByLabelText("Nom")).toHaveValue(""));
    const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(url).toBe("/api/users");
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({
      nom: "Mariam Camara",
      identifiant: "622000001",
      motDePasseProvisoire: "provisoire1",
      role: "VENDEUR",
    });
  });

  it("signale l'identifiant déjà utilisé sur le formulaire", async () => {
    respond(409, {
      success: false,
      error: {
        statusCode: 409,
        code: "IDENTIFIANT_ALREADY_USED",
        message: "Cet identifiant est déjà utilisé.",
      },
    });
    renderWithProviders(<CreateUserForm />);
    await fill();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Cet identifiant est déjà utilisé.",
    );
    expect(screen.getByLabelText("Identifiant")).toHaveAttribute("aria-invalid", "true");
  });
});
