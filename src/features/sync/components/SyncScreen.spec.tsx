import "fake-indexeddb/auto";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/offline/db";
import { enqueue } from "@/lib/offline/outbox";
import { stubApi } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { SyncScreen } from "./SyncScreen";

let search = "";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const me = (permissions: string[]) => ({
  id: "u1",
  nom: "Admin",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions,
});

const base = { userId: "u1", deviceId: "d1", payload: {} };

describe("SyncScreen", () => {
  beforeEach(async () => {
    search = "";
    const db = getDb();
    await Promise.all(db.tables.map((table) => table.clear()));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("file vide : « Tout a été envoyé »", async () => {
    stubApi({ "GET /api/auth/me": me(["sync.push"]) });
    renderWithProviders(<SyncScreen />);

    expect(await screen.findByText("Tout a été envoyé.")).toBeInTheDocument();
    expect(
      screen.getByText("Pas encore synchronisé sur cet appareil."),
    ).toBeInTheDocument();
  });

  it("liste les opérations qui attendent, avec leur état et leur motif de refus", async () => {
    const db = getDb();
    await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });
    const rejected = await enqueue(db, {
      ...base,
      type: "customer.payment",
      entityId: "c1",
    });
    await db.outbox
      .where("opId")
      .equals(rejected)
      .modify({ status: "rejected", lastError: "Client introuvable." });
    stubApi({ "GET /api/auth/me": me(["sync.push"]) });
    renderWithProviders(<SyncScreen />);

    expect(await screen.findByText("2 opérations en attente")).toBeInTheDocument();
    expect(screen.getByText("Vente")).toBeInTheDocument();
    expect(screen.getByText("En attente")).toBeInTheDocument();
    expect(screen.getByText("Remboursement de dette")).toBeInTheDocument();
    expect(screen.getByText("Client introuvable.")).toBeInTheDocument();
    expect(screen.getByText("Refusée")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Réessayer les opérations en erreur" }),
    ).toBeInTheDocument();
  });

  it("« Réessayer » remet les opérations refusées en file", async () => {
    const db = getDb();
    const opId = await enqueue(db, { ...base, type: "sale.create", entityId: "s1" });
    await db.outbox
      .where("opId")
      .equals(opId)
      .modify({ status: "rejected", lastError: "Refusée." });
    stubApi({
      "GET /api/auth/me": me(["sync.push"]),
      "POST /api/sync/push": { resultats: [] },
      "GET /api/sync/pull": {
        cursor: "0",
        hasMore: false,
        boutique: { nom: "B", adresse: null, telephone: null, plafondRemisePct: 0 },
        produits: [],
        conditionnements: [],
        categories: [],
        unites: [],
        clients: [],
        stocks: [],
        supprimes: [],
      },
    });
    renderWithProviders(<SyncScreen />);

    await userEvent.click(
      await screen.findByRole("button", { name: "Réessayer les opérations en erreur" }),
    );

    await waitFor(async () => {
      const [op] = await db.outbox.toArray();
      expect(op?.status).not.toBe("rejected");
    });
  });

  it("une opération refusée n'est pas « à jour » et peut être supprimée après confirmation", async () => {
    const db = getDb();
    const opId = await enqueue(db, { ...base, type: "customer.create", entityId: "c1" });
    await db.customers.put({ id: "c1", nom: "Doublon", telephone: null });
    await db.outbox
      .where("opId")
      .equals(opId)
      .modify({ status: "rejected", lastError: "Refusé." });
    stubApi({ "GET /api/auth/me": me(["sync.push"]) });
    renderWithProviders(<SyncScreen />);

    expect(
      await screen.findByText("1 opération refusée par le serveur"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Tout est à jour")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    expect(await db.outbox.count()).toBe(1);
    await userEvent.click(
      screen.getByRole("button", { name: "Supprimer définitivement" }),
    );

    await waitFor(async () => expect(await db.outbox.count()).toBe(0));
    expect(await db.customers.get("c1")).toBeUndefined();
  });

  it("alerte quand une opération attend depuis plus de 24 heures (SYN-08)", async () => {
    await enqueue(getDb(), {
      ...base,
      type: "sale.create",
      entityId: "s1",
      occurredAt: new Date(Date.now() - 25 * 3_600_000).toISOString(),
    });
    stubApi({ "GET /api/auth/me": me(["sync.push"]) });
    renderWithProviders(<SyncScreen />);

    expect(await screen.findByRole("alert")).toHaveTextContent("plus de 24 heures");
  });

  it("pas d'alerte pour une opération récente", async () => {
    await enqueue(getDb(), { ...base, type: "sale.create", entityId: "s1" });
    stubApi({ "GET /api/auth/me": me(["sync.push"]) });
    renderWithProviders(<SyncScreen />);

    await screen.findByText("1 opération en attente");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("la déconnexion bloquée est expliquée (SYN-08)", async () => {
    search = "deconnexion=bloquee";
    stubApi({ "GET /api/auth/me": me(["sync.push"]) });
    renderWithProviders(<SyncScreen />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "la déconnexion est impossible",
    );
  });

  it("l'admin voit les ventes à vérifier avec leur nombre", async () => {
    stubApi({
      "GET /api/auth/me": me(["sync.push", "anomalies.manage"]),
      "GET /api/anomalies/summary": { aVerifier: 3 },
    });
    renderWithProviders(<SyncScreen />);

    const link = await screen.findByRole("link", { name: /Ventes à vérifier/ });
    expect(link).toHaveAttribute("href", "/ventes/a-verifier");
    expect(await screen.findByText("3")).toBeInTheDocument();
  });

  it("un vendeur ne voit pas les ventes à vérifier", async () => {
    stubApi({ "GET /api/auth/me": me(["sync.push"]) });
    renderWithProviders(<SyncScreen />);

    await screen.findByText("Tout a été envoyé.");
    expect(
      screen.queryByRole("link", { name: /Ventes à vérifier/ }),
    ).not.toBeInTheDocument();
  });
});
