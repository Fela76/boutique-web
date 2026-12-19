"use client";

import { useSyncExternalStore } from "react";
import * as z from "zod";

/**
 * Nom et logo de la boutique gardés sur l'appareil : la page de connexion (sans session) peut
 * ainsi montrer « sa » boutique. Rien de secret : c'est ce que l'on voit sur le reçu.
 */
export const BRAND_STORAGE_KEY = "boutik-brand";

const brandSchema = z.object({ nom: z.string(), logoUrl: z.string().nullable() });
export type BoutiqueBrand = z.infer<typeof brandSchema>;

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedValue: BoutiqueBrand | null = null;

function read(): BoutiqueBrand | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(BRAND_STORAGE_KEY);
  } catch {
    return null;
  }
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  cachedValue = null;
  if (raw !== null) {
    try {
      const parsed = brandSchema.safeParse(JSON.parse(raw));
      if (parsed.success) cachedValue = parsed.data;
    } catch {
      cachedValue = null;
    }
  }
  return cachedValue;
}

export function saveBoutiqueBrand(brand: BoutiqueBrand): void {
  const raw = JSON.stringify(brand);
  try {
    if (localStorage.getItem(BRAND_STORAGE_KEY) === raw) return;
    localStorage.setItem(BRAND_STORAGE_KEY, raw);
  } catch {
    return; // stockage plein ou refusé : le nom reste visible dans l'application
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Nom et logo connus sur cet appareil (`null` avant la première connexion). */
export function useBoutiqueBrand(): BoutiqueBrand | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
