"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  DARK_CLASS,
  parsePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from "./theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();

function readStored(): string | null {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null; // stockage bloqué (navigation privée) : on suit le système
  }
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    media.removeEventListener("change", onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Valeur stable (une chaîne) : `useSyncExternalStore` compare par égalité. */
function getSnapshot(): string {
  return `${parsePreference(readStored())}|${window.matchMedia(DARK_QUERY).matches}`;
}

/** Côté serveur, rien n'est connu : le script de `<head>` a déjà posé la classe. */
function getServerSnapshot(): string {
  return "system|false";
}

export interface ThemeState {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
}

/** Thème de l'application : choix gardé sur l'appareil, sinon celui du système. */
export function useTheme(): ThemeState {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [rawPreference = "system", rawSystemDark = "false"] = snapshot.split("|");
  const preference = parsePreference(rawPreference);
  const resolved = resolveTheme(preference, rawSystemDark === "true");

  const setPreference = useCallback((next: ThemePreference) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Stockage bloqué : le choix ne vaut que pour cette page.
    }
    const systemDark = window.matchMedia(DARK_QUERY).matches;
    document.documentElement.classList.toggle(
      DARK_CLASS,
      resolveTheme(next, systemDark) === "dark",
    );
    listeners.forEach((listener) => listener());
  }, []);

  return { preference, resolved, setPreference };
}
