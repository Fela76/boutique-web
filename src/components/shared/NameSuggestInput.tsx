"use client";

import { useTranslations } from "next-intl";
import { useId, useState, type KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { NameSuggestion } from "@/lib/suggestions/search";
import {
  useNameSuggestions,
  useSuggestionsEnabled,
} from "@/lib/suggestions/use-name-suggestions";

/**
 * Le champ « Nom » d'un produit, avec des suggestions de noms sous le champ (boutique « électronique »
 * seulement : sans ce profil, c'est un champ ordinaire). Dès deux lettres, jusqu'à six noms ; toucher
 * l'un d'eux appelle `onPick` (le parent remplit le nom et la catégorie). Tout reste modifiable.
 * Clavier : flèches pour choisir, Entrée pour valider, Échap pour fermer.
 */
export function NameSuggestInput({
  id,
  value,
  onChange,
  onPick,
  placeholder,
  invalid = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onPick: (suggestion: NameSuggestion) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  const t = useTranslations("produits.suggestions");
  const listId = useId();
  const enabled = useSuggestionsEnabled();
  const suggestions = useNameSuggestions(value);
  const [focused, setFocused] = useState(false);
  // Fermée « pour ce texte » : elle se rouvre dès qu'on tape autre chose.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ text: string; index: number }>({
    text: "",
    index: -1,
  });

  const open = focused && closedFor !== value && suggestions.length > 0;
  const active = cursor.text === value ? cursor.index : -1;
  const optionId = (index: number): string => `${listId}-${index}`;

  function pick(suggestion: NameSuggestion): void {
    setClosedFor(suggestion.nom);
    onPick(suggestion);
  }

  function move(step: 1 | -1): void {
    const count = suggestions.length;
    const next =
      active === -1 ? (step === 1 ? 0 : count - 1) : (active + step + count) % count;
    setCursor({ text: value, index: next });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (suggestions.length === 0) return;
      event.preventDefault();
      if (!open) setClosedFor(null);
      else move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter" && open && active >= 0) {
      const chosen = suggestions[active];
      if (chosen === undefined) return;
      event.preventDefault();
      pick(chosen);
    } else if (event.key === "Escape" && open) {
      // La fenêtre autour ne doit pas se fermer : Échap ne ferme ici que la liste.
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      setClosedFor(value);
    }
  }

  return (
    <div className="relative">
      <Input
        kind="commercialName"
        id={id}
        autoComplete="off"
        {...(enabled
          ? {
              role: "combobox",
              "aria-autocomplete": "list" as const,
              "aria-expanded": open,
              "aria-controls": open ? listId : undefined,
              "aria-activedescendant": open && active >= 0 ? optionId(active) : undefined,
            }
          : {})}
        placeholder={placeholder}
        value={value}
        aria-invalid={invalid}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={onKeyDown}
        onChange={(event) => onChange(event.target.value)}
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={t("liste")}
          className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-field border border-border bg-card shadow-card"
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={`${suggestion.existing ? "e" : "s"}-${suggestion.nom}`}
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              // Garde le focus dans le champ : sinon le clic arriverait après la fermeture de la liste.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(suggestion)}
              className={cn(
                "flex min-h-11 cursor-pointer flex-col justify-center border-b border-border px-4 py-1.5 last:border-b-0",
                index === active ? "bg-muted" : "hover:bg-muted",
              )}
            >
              <span className="font-medium text-foreground">{suggestion.nom}</span>
              {suggestion.existing || suggestion.categorie !== null ? (
                <span className="text-xs text-muted-foreground">
                  {suggestion.existing ? t("existe") : null}
                  {suggestion.existing && suggestion.categorie !== null ? " · " : null}
                  {suggestion.categorie}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
