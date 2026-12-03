"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getDb } from "./db";
import { SHOP_SETTINGS } from "./sync-engine";

export interface ShopSettings {
  nom: string;
  adresse: string | null;
  telephone: string | null;
  /** Remise maximale du vendeur, en % du sous-total (RG-04). */
  plafondRemisePct: number;
}

/** Les réglages de la boutique reçus au dernier pull (SYN-03) ; `undefined` tant qu'il n'y en a pas. */
export function useShopSettings(): ShopSettings | undefined {
  return useLiveQuery(async () => {
    const raw = (await getDb().meta.get(SHOP_SETTINGS))?.value;
    return raw === undefined ? undefined : (JSON.parse(raw) as ShopSettings);
  }, []);
}
