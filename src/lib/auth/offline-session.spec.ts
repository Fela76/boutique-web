import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BoutiqueDb } from "@/lib/offline/db";
import {
  clearOfflineSession,
  loadOfflineUser,
  refreshOfflineSession,
  saveOfflineSession,
  updateOfflinePassword,
  verifyOfflineLogin,
} from "./offline-session";
import type { SessionUser } from "./session-user";

const user: SessionUser = {
  id: "u1",
  nom: "Aminata",
  role: "VENDEUR",
  boutiqueId: "b1",
  deviceId: "d1",
  mustChangePassword: false,
  permissions: ["sales.create"],
};
const creds = { identifiant: "622000222", motDePasse: "secret-123" };
const day = 86_400_000;
const t0 = new Date("2026-12-03T08:00:00.000Z");

describe("session hors ligne (SYN-05)", () => {
  let db: BoutiqueDb;
  beforeEach(() => {
    db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
  });
  afterEach(async () => {
    await db.delete();
  });

  it("le bon identifiant et le bon mot de passe rouvrent la session", async () => {
    await saveOfflineSession(db, creds, user, t0);

    expect(await verifyOfflineLogin(db, creds, new Date(t0.getTime() + day))).toEqual(
      user,
    );
  });

  it("un mauvais mot de passe ou un autre identifiant : refusé", async () => {
    await saveOfflineSession(db, creds, user, t0);

    expect(
      await verifyOfflineLogin(db, { ...creds, motDePasse: "autre" }, t0),
    ).toBeNull();
    expect(
      await verifyOfflineLogin(db, { ...creds, identifiant: "622999999" }, t0),
    ).toBeNull();
  });

  it("le mot de passe n'est jamais gardé en clair", async () => {
    await saveOfflineSession(db, creds, user, t0);

    const raw = (await db.meta.get("session.offline"))?.value ?? "";
    expect(raw).not.toContain("secret-123");
    expect(raw).toContain("hash");
  });

  it("au-delà de 7 jours sans connexion en ligne : plus de session hors ligne", async () => {
    await saveOfflineSession(db, creds, user, t0);

    const after = new Date(t0.getTime() + 7 * day + 1_000);
    expect(await verifyOfflineLogin(db, creds, after)).toBeNull();
    expect(await loadOfflineUser(db, after)).toBeNull();
    expect(await loadOfflineUser(db, new Date(t0.getTime() + 6 * day))).toEqual(user);
  });

  it("une confirmation par le serveur repart pour 7 jours et met l'utilisateur à jour", async () => {
    await saveOfflineSession(db, creds, user, t0);
    const later = new Date(t0.getTime() + 5 * day);

    await refreshOfflineSession(db, { ...user, nom: "Aminata D." }, later);

    const check = new Date(later.getTime() + 6 * day);
    expect((await loadOfflineUser(db, check))?.nom).toBe("Aminata D.");
  });

  it("une confirmation pour un autre utilisateur ne change rien", async () => {
    await saveOfflineSession(db, creds, user, t0);

    await refreshOfflineSession(
      db,
      { ...user, id: "u9" },
      new Date(t0.getTime() + 5 * day),
    );

    expect(await loadOfflineUser(db, new Date(t0.getTime() + 8 * day))).toBeNull();
  });

  it("après un changement de mot de passe, seul le nouveau ouvre la session hors ligne", async () => {
    const provisional = { ...creds, motDePasse: "provisoire-1" };
    await saveOfflineSession(db, provisional, { ...user, mustChangePassword: true }, t0);

    await updateOfflinePassword(db, "nouveau-mdp-2", user, t0);

    expect(await verifyOfflineLogin(db, provisional, t0)).toBeNull();
    expect(
      await verifyOfflineLogin(db, { ...creds, motDePasse: "nouveau-mdp-2" }, t0),
    ).toEqual(user);
  });

  it("sans session gardée : rien", async () => {
    expect(await verifyOfflineLogin(db, creds, t0)).toBeNull();
    expect(await loadOfflineUser(db, t0)).toBeNull();
  });

  it("effacée à la déconnexion", async () => {
    await saveOfflineSession(db, creds, user, t0);
    await clearOfflineSession(db);

    expect(await verifyOfflineLogin(db, creds, t0)).toBeNull();
  });
});
