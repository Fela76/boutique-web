import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { DevicesList } from "./DevicesList";

vi.mock("@/lib/auth/use-current-user", async () => {
  const { adminFixture } = await import("../lib/fixtures");
  return { useCurrentUser: () => ({ data: adminFixture }) };
});

const devices = [
  { id: "d1", code: "A1", nom: "Téléphone de Mariam", actif: true, dernierSyncAt: null },
  { id: "d2", code: "A2", nom: "Caisse du fond", actif: true, dernierSyncAt: null },
  { id: "d3", code: "A3", nom: "Vieux téléphone", actif: false, dernierSyncAt: null },
];

describe("DevicesList", () => {
  it("renomme un appareil", async () => {
    const user = userEvent.setup();
    const { calls } = stubApi({
      "GET /api/devices": devices,
      "PATCH /api/devices/d1": { ...devices[0], nom: "Caisse 1" },
    });
    renderWithProviders(<DevicesList currentDeviceId="d1" />);

    await user.click(
      await screen.findByRole("button", { name: "Renommer Téléphone de Mariam" }),
    );
    const field = await screen.findByLabelText("Nom");
    await user.clear(field);
    await user.type(field, "Caisse 1");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ nom: "Caisse 1" }),
    );
  });

  it("demande confirmation avant de retirer un appareil", async () => {
    const user = userEvent.setup();
    const { calls } = stubApi({
      "GET /api/devices": devices,
      "PATCH /api/devices/d2": { ...devices[1], actif: false },
    });
    renderWithProviders(<DevicesList currentDeviceId="d1" />);

    await user.click(await screen.findByRole("button", { name: "Retirer" }));
    expect(calls.some((c) => c.method === "PATCH")).toBe(false);
    expect(screen.getByText(/sera déconnecté tout de suite/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retirer l'appareil" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ actif: false }),
    );
  });

  it("l'appareil en cours ne se retire pas, un appareil retiré se réactive", async () => {
    const user = userEvent.setup();
    const { calls } = stubApi({
      "GET /api/devices": devices,
      "PATCH /api/devices/d3": { ...devices[2], actif: true },
    });
    renderWithProviders(<DevicesList currentDeviceId="d1" />);

    expect(await screen.findByText("Cet appareil")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Retirer" })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Réactiver" }));
    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ actif: true }),
    );
  });
});

describe("DevicesList sans appareil", () => {
  it("dit pourquoi la liste est vide au lieu de disparaître", async () => {
    stubApi({ "GET /api/devices": [] });
    renderWithProviders(<DevicesList currentDeviceId={null} />);
    expect(await screen.findByText(/Aucun appareil enregistré/)).toBeInTheDocument();
  });
});

describe("DevicesList : suppression", () => {
  it("supprime un appareil après confirmation, jamais celui qu'on utilise", async () => {
    const user = userEvent.setup();
    const { calls } = stubApi({
      "GET /api/devices": devices,
      "DELETE /api/devices/d2": new Response(null, { status: 204 }),
    });
    renderWithProviders(<DevicesList currentDeviceId="d1" />);

    await screen.findByText("Cet appareil");
    expect(
      screen.queryByRole("button", { name: "Supprimer Téléphone de Mariam" }),
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "Supprimer Caisse du fond" }));
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    await user.click(screen.getByRole("button", { name: "Supprimer l'appareil" }));

    await waitFor(() => expect(calls.some((c) => c.method === "DELETE")).toBe(true));
  });
});
