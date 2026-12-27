"use client";

import { useEffect, useRef } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import { NameSuggestInput } from "@/components/shared/NameSuggestInput";
import { categoryIdFor, type NameSuggestion } from "@/lib/suggestions/search";
import { useCategories } from "../api/queries";
import type { ProductFormValues } from "../lib/form-model";
import { FormField } from "./FormField";

/**
 * Le champ « Nom du produit » de la fiche, avec les suggestions de noms (boutique électronique
 * seulement). Choisir une suggestion remplit le nom, et la catégorie si elle existe et est active.
 * Si la liste des catégories n'est pas encore arrivée, la catégorie attend et se remplit à son arrivée.
 */
export function ProductNameField({
  form,
  error,
}: {
  form: UseFormReturn<ProductFormValues>;
  error: string | null;
}) {
  const t = useTranslations("produits.formulaire");
  const nom = useWatch({ control: form.control, name: "nom" });
  const categories = useCategories();
  // Le nom de catégorie d'une suggestion choisie trop tôt.
  const waiting = useRef<string | null>(null);

  function applyCategory(name: string, list: NonNullable<typeof categories.data>): void {
    const found = categoryIdFor(name, list);
    if (found !== null) form.setValue("categoryId", found, { shouldDirty: true });
  }

  useEffect(() => {
    if (waiting.current === null || categories.data === undefined) return;
    const name = waiting.current;
    waiting.current = null;
    applyCategory(name, categories.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seule l'arrivée des catégories compte
  }, [categories.data]);

  function pickSuggestion(suggestion: NameSuggestion): void {
    form.setValue("nom", suggestion.nom, { shouldDirty: true, shouldValidate: true });
    if (suggestion.categorie === null) return;
    if (categories.data === undefined) waiting.current = suggestion.categorie;
    else applyCategory(suggestion.categorie, categories.data);
  }

  return (
    <FormField label={t("nom")} id="nom" error={error}>
      <NameSuggestInput
        id="nom"
        value={nom}
        placeholder={t("nomExemple")}
        invalid={form.formState.errors.nom !== undefined}
        onChange={(value) => form.setValue("nom", value, { shouldDirty: true })}
        onPick={pickSuggestion}
      />
    </FormField>
  );
}
