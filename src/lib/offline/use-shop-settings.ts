"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getDb } from "./db";
import { SHOP_SETTINGS } from "./sync-engine";

export interface ShopSettings {
  nom: string;
  /** Absent dans une copie faite avant les profils : général. */
  profil?: "GENERAL" | "ELECTRONIQUE";
  adresse: string | null;
  telephone: string | null;
  /** Remise maximale du vendeur, en % du sous-total (RG-04). */
  plafondRemisePct: number;
  /** Les réglages ci-dessous manquent dans une copie faite avant les réglages : valeurs d'avant. */
  slogan?: string | null;
  quartier?: string | null;
  ville?: string | null;
  telephone2?: string | null;
  whatsapp?: string | null;
  rccm?: string | null;
  nif?: string | null;
  recuAfficheLogo?: boolean;
  recuAfficheAdresse?: boolean;
  recuAfficheTelephones?: boolean;
  recuAfficheLegal?: boolean;
  recuAfficheQr?: boolean;
  recuLargeurMm?: number;
  messageRecu?: string | null;
  moyensPaiement?: ("ESPECES" | "ORANGE_MONEY" | "MTN_MOMO")[];
  numeroMarchand?: string | null;
}

export const ALL_PAYMENT_METHODS = ["ESPECES", "ORANGE_MONEY", "MTN_MOMO"] as const;

/** Les moyens de paiement acceptés, lus sur l'appareil : tous tant que rien n'a été copié. */
export function useAcceptedPayments(): readonly (
  "ESPECES" | "ORANGE_MONEY" | "MTN_MOMO"
)[] {
  const settings = useShopSettings();
  return settings?.moyensPaiement ?? ALL_PAYMENT_METHODS;
}

/** Les réglages de la boutique reçus au dernier pull (SYN-03) ; `undefined` tant qu'il n'y en a pas. */
export function useShopSettings(): ShopSettings | undefined {
  return useLiveQuery(async () => {
    const raw = (await getDb().meta.get(SHOP_SETTINGS))?.value;
    return raw === undefined ? undefined : (JSON.parse(raw) as ShopSettings);
  }, []);
}
