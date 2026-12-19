"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  parseTextSize,
  TEXT_SIZE_ATTRIBUTE,
  TEXT_SIZE_STORAGE_KEY,
  type TextSize,
} from "./text-size";

const listeners = new Set<() => void>();

function readStored(): string | null {
  try {
    return localStorage.getItem(TEXT_SIZE_STORAGE_KEY);
  } catch {
    return null; // stockage bloqué : taille normale
  }
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getServerSnapshot(): TextSize {
  return "normal";
}

/** Taille du texte de toute l'application ; le changement s'applique tout de suite. */
export function useTextSize(): { size: TextSize; setSize: (size: TextSize) => void } {
  const size = useSyncExternalStore(
    subscribe,
    () => parseTextSize(readStored()),
    getServerSnapshot,
  );
  const setSize = useCallback((next: TextSize) => {
    try {
      localStorage.setItem(TEXT_SIZE_STORAGE_KEY, next);
    } catch {
      // stockage bloqué : le choix vaut jusqu'au rechargement
    }
    if (next === "large") {
      document.documentElement.setAttribute(TEXT_SIZE_ATTRIBUTE, "large");
    } else {
      document.documentElement.removeAttribute(TEXT_SIZE_ATTRIBUTE);
    }
    listeners.forEach((listener) => listener());
  }, []);
  return { size, setSize };
}
