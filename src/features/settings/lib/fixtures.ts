import { PERMISSION_KEYS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import type { Boutique } from "../api/schemas";

/** Une boutique complète pour les tests d'écran. */
export const boutiqueFixture: Boutique = {
  id: "b1",
  nom: "Alimentation Bah & Frères",
  slogan: null,
  adresse: "Madina, Conakry",
  quartier: null,
  ville: null,
  telephone: "+224622451890",
  telephone2: null,
  whatsapp: null,
  email: "bah@example.com",
  rccm: null,
  nif: null,
  logoUrl: null,
  plafondRemisePct: 5,
  recuAfficheLogo: true,
  recuAfficheAdresse: true,
  recuAfficheTelephones: true,
  recuAfficheLegal: false,
  recuAfficheQr: true,
  recuLargeurMm: 80,
  messageRecu: null,
  moyensPaiement: ["ESPECES", "ORANGE_MONEY", "MTN_MOMO"],
  numeroMarchand: null,
};

/** L'administrateur connecté, pour les tests d'écran. */
export const adminFixture: SessionUser = {
  id: "u1",
  nom: "Fatou Bah",
  role: "ADMIN",
  boutiqueId: "b1",
  deviceId: null,
  mustChangePassword: false,
  permissions: [...PERMISSION_KEYS],
};
