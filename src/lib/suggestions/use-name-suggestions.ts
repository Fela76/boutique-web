"use client";

import { useEffect, useMemo, useState } from "react";
import { loadCatalogIndex } from "@/lib/offline/local-catalog";
import { useShopSettings } from "@/lib/offline/use-shop-settings";
import { normalizeText } from "@/lib/text/normalize-name";
import {
  MAX_SUGGESTIONS,
  MIN_LETTERS,
  searchSuggestions,
  type ExistingName,
  type NameSuggestion,
} from "./search";

const NONE: ExistingName[] = [];

/** Vrai quand la boutique a le profil « électronique et électroménager » : seul à proposer des noms. */
export function useSuggestionsEnabled(): boolean {
  return useShopSettings()?.profil === "ELECTRONIQUE";
}

/**
 * Les suggestions de noms pour ce qui est tapé. Tout se passe sur l'appareil (fichier local et copie
 * du catalogue) : aucun appel réseau, donc rien à attendre ni hors ligne. Sans le profil
 * « électronique », la liste est toujours vide.
 */
export function useNameSuggestions(text: string): NameSuggestion[] {
  const enabled = useSuggestionsEnabled();
  const wanted = enabled && normalizeText(text).length >= MIN_LETTERS;
  const [found, setFound] = useState<{ text: string; items: ExistingName[] }>({
    text: "",
    items: [],
  });

  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    void loadCatalogIndex().then((index) => {
      if (cancelled || index === null) return;
      const items = index
        .query({ search: text, take: MAX_SUGGESTIONS })
        .items.filter((entry) => entry.product.actif)
        .map((entry) => ({
          nom: entry.product.nom,
          categorie:
            entry.product.categoryId === null
              ? null
              : (index.category(entry.product.categoryId)?.nom ?? null),
        }));
      setFound({ text, items });
    });
    return () => {
      cancelled = true;
    };
  }, [wanted, text]);

  const existing = found.text === text ? found.items : NONE;
  return useMemo(
    () => (wanted ? searchSuggestions(text, existing) : []),
    [wanted, text, existing],
  );
}
