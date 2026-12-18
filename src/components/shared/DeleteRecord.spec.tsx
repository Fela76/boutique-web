import "fake-indexeddb/auto";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSION_KEYS, type PermissionKey } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { getDb } from "@/lib/offline/db";
import { apiError, stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { DeleteRecord } from "./DeleteRecord";

let permissions: readonly PermissionKey[];
vi.mock("@/lib/auth/use-current-user", () => ({
  useCurrentUser: () => ({
    data: {
      id: "u1",
      nom: "Fatou",
      role: "ADMIN",
      boutiqueId: "b1",
      deviceId: null,
      mustChangePassword: false,
      permissions: [...permissions],
    } satisfies SessionUser,
  }),
}));

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace, prefetch: vi.fn() }),
}));

function show() {
  renderWithProviders(
    <DeleteRecord
      kind="category"
      id="c1"
      name="Boissons"
      backHref="/produits/categories"
    />,
  );
}

describe("DeleteRecord", () => {
  beforeEach(() => {
    permissions = [...PERMISSION_KEYS];
    replace.mockClear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("n'apparaît pas sans la permission de supprimer", () => {
    permissions = PERMISSION_KEYS.filter((key) => key !== "records.delete");
    show();
    expect(screen.queryByRole("button", { name: "Supprimer" })).not.toBeInTheDocument();
  });

  it("demande confirmation, supprime, retire la copie locale et revient à la liste", async () => {
    await getDb().categories.put({ id: "c1", nom: "Boissons", actif: true });
    const api = stubApi({
      "DELETE /api/categories/c1": new Response(null, { status: 204 }),
    });
    show();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    expect(screen.getByText("Supprimer « Boissons » ?")).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: "Oui, supprimer" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/produits/categories"));
    expect(api.calls[0]?.method).toBe("DELETE");
    expect(await getDb().categories.get("c1")).toBeUndefined();
  });

  it("une fiche avec historique : le message du serveur et le conseil de désactiver", async () => {
    stubApi({
      "DELETE /api/categories/c1": apiError(
        409,
        "CANNOT_DELETE_HAS_HISTORY",
        "« Boissons » ne peut pas être supprimée : elle a déjà 12 produits.",
      ),
    });
    show();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    await userEvent.click(screen.getByRole("button", { name: "Oui, supprimer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "elle a déjà 12 produits. Désactivez-la à la place.",
    );
    expect(replace).not.toHaveBeenCalled();
  });
});
