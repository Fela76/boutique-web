import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS, type PermissionKey } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { renderWithProviders } from "@/test/render";
import { CategoriesScreen } from "./CategoriesScreen";

let currentUser: SessionUser;
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({ data: currentUser }),
}));

const admin: SessionUser = {
  id: "u1",
  nom: "Fatou",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};
const vendeurPermissions: PermissionKey[] = ["categories.read", "sales.create"];

const boissons = { id: "c1", nom: "Boissons", actif: true, produits: 12 };
const divers = { id: "c2", nom: "Divers", actif: false, produits: 0 };

interface Call {
  method: string;
  url: string;
  body: unknown;
}

/** Faux serveur : liste fixe, enregistre les appels d'écriture. */
function stubServer(
  list: unknown[],
  write?: (call: Call) => Response,
): { calls: Call[] } {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (method === "GET") {
        return Promise.resolve(
          new Response(JSON.stringify({ success: true, data: list, meta: {} }), {
            status: 200,
          }),
        );
      }
      const call: Call = {
        method,
        url,
        body: JSON.parse(String(init?.body)) as unknown,
      };
      calls.push(call);
      return Promise.resolve(
        write?.(call) ??
          new Response(
            JSON.stringify({
              success: true,
              data: { ...boissons, ...(call.body as object) },
              meta: {},
            }),
            { status: 200 },
          ),
      );
    }),
  );
  return { calls };
}

describe("CategoriesScreen", () => {
  beforeEach(() => {
    currentUser = admin;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("liste les catégories avec leur nombre de produits et leur état", async () => {
    stubServer([boissons, divers]);
    renderWithProviders(<CategoriesScreen />);

    expect(await screen.findByText("Boissons")).toBeInTheDocument();
    expect(screen.getByText("12 produits")).toBeInTheDocument();
    expect(screen.getByText("Aucun produit")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Désactivée")).toBeInTheDocument();
  });

  it("crée une catégorie depuis la feuille « Nouvelle catégorie »", async () => {
    const { calls } = stubServer([boissons]);
    renderWithProviders(<CategoriesScreen />);
    await screen.findByText("Boissons");

    await userEvent.click(screen.getByRole("button", { name: "Ajouter une catégorie" }));
    const sheet = screen.getByRole("dialog", { name: "Nouvelle catégorie" });
    await userEvent.type(
      within(sheet).getByLabelText("Nom de la catégorie"),
      "Quincaillerie",
    );
    await userEvent.click(within(sheet).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls).toEqual([
      {
        method: "POST",
        url: "/api/categories",
        body: { nom: "Quincaillerie", id: expect.any(String) as string },
      },
    ]);
  });

  it("demande un nom quand il est vide", async () => {
    const { calls } = stubServer([boissons]);
    renderWithProviders(<CategoriesScreen />);
    await screen.findByText("Boissons");

    await userEvent.click(screen.getByRole("button", { name: "Ajouter une catégorie" }));
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ce champ est obligatoire.",
    );
    expect(calls).toHaveLength(0);
  });

  it("montre le message de l'API quand le nom existe déjà", async () => {
    stubServer(
      [boissons],
      () =>
        new Response(
          JSON.stringify({
            success: false,
            error: {
              statusCode: 409,
              code: "NAME_ALREADY_USED",
              message: "Une catégorie « Boissons » existe déjà.",
            },
          }),
          { status: 409 },
        ),
    );
    renderWithProviders(<CategoriesScreen />);
    await screen.findByText("Boissons");

    await userEvent.click(screen.getByRole("button", { name: "Ajouter une catégorie" }));
    await userEvent.type(screen.getByLabelText("Nom de la catégorie"), "boissons");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Une catégorie « Boissons » existe déjà.",
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("renomme une catégorie et explique qu'elle ne se supprime pas", async () => {
    const { calls } = stubServer([boissons]);
    renderWithProviders(<CategoriesScreen />);
    await userEvent.click(await screen.findByRole("button", { name: /Boissons/ }));

    const sheet = screen.getByRole("dialog", { name: "Modifier la catégorie" });
    expect(
      within(sheet).getByText(/12 produits utilisent cette catégorie/),
    ).toBeInTheDocument();
    const input = within(sheet).getByLabelText("Nom de la catégorie");
    await userEvent.clear(input);
    await userEvent.type(input, "Boissons fraîches");
    await userEvent.click(within(sheet).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toEqual({
      method: "PATCH",
      url: "/api/categories/c1",
      body: { nom: "Boissons fraîches" },
    });
  });

  it("désactive puis réactive", async () => {
    const { calls } = stubServer([boissons, divers]);
    renderWithProviders(<CategoriesScreen />);

    await userEvent.click(await screen.findByRole("button", { name: /Boissons/ }));
    await userEvent.click(screen.getByRole("button", { name: "Désactiver" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({ url: "/api/categories/c1", body: { actif: false } });

    await userEvent.click(await screen.findByRole("button", { name: /Divers/ }));
    await userEvent.click(screen.getByRole("button", { name: "Réactiver" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]).toMatchObject({ url: "/api/categories/c2", body: { actif: true } });
  });

  it("le vendeur voit la liste sans pouvoir la modifier", async () => {
    currentUser = { ...admin, role: "VENDEUR", permissions: vendeurPermissions };
    stubServer([boissons]);
    renderWithProviders(<CategoriesScreen />);

    expect(await screen.findByText("Boissons")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Ajouter une catégorie" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Boissons/ })).toBeDisabled();
  });
});
