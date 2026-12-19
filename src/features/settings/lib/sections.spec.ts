import { describe, expect, it } from "vitest";
import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { sectionOfPath, visibleSections } from "./sections";

const admin: SessionUser = {
  id: "u1",
  nom: "Fatou",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};
const vendeur: SessionUser = {
  ...admin,
  role: "VENDEUR",
  permissions: ["boutique.read"],
};

describe("sections des réglages", () => {
  it("l'admin voit les sept sections", () => {
    expect(visibleSections(admin).map((s) => s.id)).toEqual([
      "profil",
      "boutique",
      "recu",
      "paiements",
      "equipe",
      "apparence",
      "apropos",
    ]);
  });

  it("le vendeur ne voit que profil, apparence et à propos", () => {
    expect(visibleSections(vendeur).map((s) => s.id)).toEqual([
      "profil",
      "apparence",
      "apropos",
    ]);
  });

  it("reconnaît la section d'après l'adresse", () => {
    expect(sectionOfPath("/reglages/recu")).toBe("recu");
    expect(sectionOfPath("/reglages/utilisateurs/nouveau")).toBe("equipe");
    expect(sectionOfPath("/reglages")).toBeNull();
  });
});
